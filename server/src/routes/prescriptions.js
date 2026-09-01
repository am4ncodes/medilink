import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';
import { notify } from '../services/integrations.js';

const r = Router();

const prescriptionSchema = z.object({
  patientId: z.string().min(1),
  medication: z.string().min(1).max(200),
  dosage: z.string().min(1).max(100),
  frequency: z.string().min(1).max(100),
  quantity: z.number().int().min(1).max(1000),
  refills: z.number().int().min(0).max(12).default(0),
  prescriberId: z.string().min(1),
  pharmacyId: z.string().optional().nullable(),
  dependentId: z.string().optional().nullable(),
  instructions: z.string().max(1000).optional().nullable(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

const refillSchema = z.object({
  pharmacyId: z.string().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

// GET /prescriptions — list prescriptions for current user (or all for doctors/admin)
r.get('/', requireAuth, asyncH(async (req, res) => {
  const where = ['doctor', 'admin'].includes(req.user.role)
    ? (req.query.patientId ? { userId: req.query.patientId } : {})
    : { userId: req.user.id };

  const status = req.query.status;
  if (status) where.status = status;

  const prescriptions = await prisma.prescription.findMany({
    where,
    include: {
      prescriber: { select: { name: true, specialty: true } },
      pharmacy: { select: { name: true, address: true, phone: true } },
      dependent: { select: { name: true, relationship: true } },
      refillRequests: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
    orderBy: { createdAt: 'desc' },
  });

  await audit(req.user.id, 'PRESCRIPTION_READ', 'Prescription:*', req, { count: prescriptions.length });
  res.json({ prescriptions });
}));

// POST /prescriptions — create a new prescription (doctor/admin only)
r.post('/', requireAuth, requireRole('doctor', 'admin'), asyncH(async (req, res) => {
  const body = prescriptionSchema.parse(req.body);

  const prescriber = await prisma.provider.findUnique({ where: { id: body.prescriberId } });
  if (!prescriber) throw httpError(404, 'Prescriber not found');

  const patient = await prisma.user.findUnique({ where: { id: body.patientId } });
  if (!patient) throw httpError(404, 'Patient not found');

  if (body.pharmacyId) {
    const pharmacy = await prisma.pharmacy.findUnique({ where: { id: body.pharmacyId } });
    if (!pharmacy) throw httpError(404, 'Pharmacy not found');
  }

  if (body.dependentId) {
    const dependent = await prisma.dependent.findUnique({ where: { id: body.dependentId } });
    if (!dependent) throw httpError(404, 'Dependent not found');
    if (dependent.userId !== body.patientId && req.user.role !== 'admin') throw httpError(403, 'Dependent does not belong to this patient');
  }

  const nextRefill = body.refills > 0 ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : null;

  const { patientId, ...prescriptionData } = body;

  const prescription = await prisma.prescription.create({
    data: {
      userId: patientId,
      ...prescriptionData,
      startDate: body.startDate ? new Date(body.startDate) : new Date(),
      endDate: body.endDate ? new Date(body.endDate) : null,
      nextRefill,
    },
    include: {
      prescriber: { select: { name: true, specialty: true } },
      pharmacy: { select: { name: true } },
      dependent: { select: { name: true } },
    },
  });

  // Notify patient
  notify.prescriptionReady(prescription.userId, {
    medication: prescription.medication,
    pharmacy: prescription.pharmacy?.name || 'your pharmacy',
  }).catch(() => {});

  await audit(req.user.id, 'PRESCRIPTION_CREATE', `Prescription:${prescription.id}`, req, body);
  res.status(201).json({ prescription });
}));

// GET /prescriptions/:id — get a specific prescription
r.get('/:id', requireAuth, asyncH(async (req, res) => {
  const prescription = await prisma.prescription.findUnique({
    where: { id: req.params.id },
    include: {
      prescriber: { select: { name: true, specialty: true } },
      pharmacy: true,
      dependent: { select: { name: true, relationship: true } },
      refillRequests: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!prescription) throw httpError(404, 'Prescription not found');

  const isOwner = prescription.userId === req.user.id;
  const isAdmin = req.user.role === 'admin';
  const isPrescriber = prescription.prescriberId === req.user.id; // simplified

  if (!isOwner && !isAdmin && !isPrescriber) throw httpError(403, 'Forbidden');

  await audit(req.user.id, 'PRESCRIPTION_READ', `Prescription:${prescription.id}`, req);
  res.json({ prescription });
}));

// PATCH /prescriptions/:id — update prescription (doctor/admin)
r.patch('/:id', requireAuth, requireRole('doctor', 'admin'), asyncH(async (req, res) => {
  const prescription = await prisma.prescription.findUnique({ where: { id: req.params.id } });
  if (!prescription) throw httpError(404, 'Prescription not found');

  const body = prescriptionSchema.partial().parse(req.body);

  if (body.pharmacyId) {
    const pharmacy = await prisma.pharmacy.findUnique({ where: { id: body.pharmacyId } });
    if (!pharmacy) throw httpError(404, 'Pharmacy not found');
  }

  const updated = await prisma.prescription.update({
    where: { id: prescription.id },
    data: body,
    include: {
      prescriber: { select: { name: true } },
      pharmacy: { select: { name: true } },
    },
  });

  await audit(req.user.id, 'PRESCRIPTION_UPDATE', `Prescription:${prescription.id}`, req, body);
  res.json({ prescription: updated });
}));

// POST /prescriptions/:id/refill — request a refill
r.post('/:id/refill', requireAuth, asyncH(async (req, res) => {
  const prescription = await prisma.prescription.findUnique({
    where: { id: req.params.id },
    include: { pharmacy: true },
  });

  if (!prescription) throw httpError(404, 'Prescription not found');

  if (prescription.userId !== req.user.id && req.user.role !== 'admin') {
    throw httpError(403, 'Not your prescription');
  }

  if (prescription.status !== 'active') {
    throw httpError(400, `Cannot refill ${prescription.status} prescription`);
  }

  if (prescription.refillsUsed >= prescription.refills) {
    throw httpError(400, 'No refills remaining');
  }

  const body = refillSchema.parse(req.body);

  if (body.pharmacyId) {
    const pharmacy = await prisma.pharmacy.findUnique({ where: { id: body.pharmacyId } });
    if (!pharmacy) throw httpError(404, 'Pharmacy not found');
  }

  const refill = await prisma.prescriptionRefill.create({
    data: {
      prescriptionId: prescription.id,
      requestedBy: req.user.id,
      pharmacyId: body.pharmacyId || prescription.pharmacyId,
      notes: body.notes,
    },
    include: { pharmacy: true },
  });

  // Update prescription
  await prisma.prescription.update({
    where: { id: prescription.id },
    data: {
      refillsUsed: { increment: 1 },
      lastFilled: new Date(),
      nextRefill: prescription.refillsUsed + 1 < prescription.refills
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        : null,
    },
  });

  notify.prescriptionReady(req.user.id, {
    medication: prescription.medication,
    pharmacy: refill.pharmacy?.name || 'your pharmacy',
  }).catch(() => {});

  await audit(req.user.id, 'PRESCRIPTION_REFILL_REQUEST', `Prescription:${prescription.id}`, req);
  res.status(201).json({ refill });
}));

// GET /pharmacies — list pharmacies
r.get('/pharmacies', requireAuth, asyncH(async (req, res) => {
  const pharmacies = await prisma.pharmacy.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
  });
  res.json({ pharmacies });
}));

// POST /pharmacies — create pharmacy (admin only)
r.post('/pharmacies', requireAuth, requireRole('admin'), asyncH(async (req, res) => {
  const body = z.object({
    name: z.string().min(1).max(200),
    address: z.string().min(1).max(500),
    phone: z.string().min(7).max(20),
    email: z.string().email().optional(),
    hours: z.string().optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
  }).parse(req.body);

  const pharmacy = await prisma.pharmacy.create({ data: body });
  await audit(req.user.id, 'PHARMACY_CREATE', `Pharmacy:${pharmacy.id}`, req, body);
  res.status(201).json({ pharmacy });
}));

export default r;