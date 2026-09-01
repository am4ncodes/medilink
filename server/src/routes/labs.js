import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';
import { notify } from '../services/integrations.js';

const r = Router();

const labOrderSchema = z.object({
  patientId: z.string().min(1),
  panel: z.string().min(1).max(100),
  tests: z.array(z.string()).min(1),
  providerId: z.string().min(1),
  dependentId: z.string().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

const labResultSchema = z.object({
  testName: z.string().min(1).max(200),
  loincCode: z.string().optional().nullable(),
  value: z.string().min(1).max(200),
  unit: z.string().optional().nullable(),
  referenceRange: z.string().optional().nullable(),
  flag: z.enum(['normal', 'high', 'low', 'critical', 'abnormal']).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

const updateOrderSchema = z.object({
  status: z.enum(['ordered', 'collected', 'processing', 'completed', 'cancelled']).optional(),
  collectedAt: z.string().datetime().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

// GET /labs/orders — list lab orders for current user (or all for doctors/admin)
r.get('/orders', requireAuth, asyncH(async (req, res) => {
  const where = ['doctor', 'admin'].includes(req.user.role)
    ? (req.query.patientId ? { userId: req.query.patientId } : {})
    : { userId: req.user.id };

  if (req.query.status) where.status = req.query.status;

  const orders = await prisma.labOrder.findMany({
    where,
    include: {
      provider: { select: { name: true, specialty: true } },
      dependent: { select: { name: true, relationship: true } },
      results: { orderBy: { resultedAt: 'desc' } },
    },
    orderBy: { orderedAt: 'desc' },
  });

  await audit(req.user.id, 'LAB_ORDER_READ', 'LabOrder:*', req, { count: orders.length });
  res.json({ orders });
}));

// POST /labs/orders — create a new lab order (doctor/admin only)
r.post('/orders', requireAuth, requireRole('doctor', 'admin'), asyncH(async (req, res) => {
  const body = labOrderSchema.parse(req.body);

  const patient = await prisma.user.findUnique({ where: { id: body.patientId } });
  if (!patient) throw httpError(404, 'Patient not found');

  const provider = await prisma.provider.findUnique({ where: { id: body.providerId } });
  if (!provider) throw httpError(404, 'Provider not found');

  if (body.dependentId) {
    const dependent = await prisma.dependent.findUnique({ where: { id: body.dependentId } });
    if (!dependent) throw httpError(404, 'Dependent not found');
    if (dependent.userId !== body.patientId && req.user.role !== 'admin') throw httpError(403, 'Dependent does not belong to this patient');
  }

  const order = await prisma.labOrder.create({
    data: {
      userId: body.patientId,
      panel: body.panel,
      tests: JSON.stringify(body.tests),
      providerId: body.providerId,
      dependentId: body.dependentId,
      notes: body.notes,
    },
    include: {
      provider: { select: { name: true, specialty: true } },
      dependent: { select: { name: true, relationship: true } },
    },
  });

  await audit(req.user.id, 'LAB_ORDER_CREATE', `LabOrder:${order.id}`, req, body);
  res.status(201).json({ order });
}));

// GET /labs/orders/:id — get a specific lab order with results
r.get('/orders/:id', requireAuth, asyncH(async (req, res) => {
  const order = await prisma.labOrder.findUnique({
    where: { id: req.params.id },
    include: {
      provider: { select: { name: true, specialty: true } },
      dependent: { select: { name: true, relationship: true } },
      results: { orderBy: { resultedAt: 'desc' } },
    },
  });

  if (!order) throw httpError(404, 'Lab order not found');

  const isOwner = order.userId === req.user.id;
  const isAdmin = req.user.role === 'admin';
  const isProvider = order.providerId === req.user.id;

  if (!isOwner && !isAdmin && !isProvider) throw httpError(403, 'Forbidden');

  // Parse tests JSON
  let tests = [];
  try { tests = JSON.parse(order.tests); } catch {}

  await audit(req.user.id, 'LAB_ORDER_READ', `LabOrder:${order.id}`, req);
  res.json({ order: { ...order, tests } });
}));

// PATCH /labs/orders/:id — update lab order status
r.patch('/orders/:id', requireAuth, requireRole('doctor', 'admin'), asyncH(async (req, res) => {
  const order = await prisma.labOrder.findUnique({ where: { id: req.params.id } });
  if (!order) throw httpError(404, 'Lab order not found');

  const body = updateOrderSchema.parse(req.body);
  const updateData = { ...body };

  if (body.status === 'collected' && !order.collectedAt) {
    updateData.collectedAt = new Date();
  }
  if (body.status === 'completed' && !order.resultedAt) {
    updateData.resultedAt = new Date();
  }

  const updated = await prisma.labOrder.update({
    where: { id: order.id },
    data: updateData,
    include: {
      provider: { select: { name: true } },
      results: { orderBy: { resultedAt: 'desc' } },
    },
  });

  await audit(req.user.id, 'LAB_ORDER_UPDATE', `LabOrder:${order.id}`, req, body);
  res.json({ order: { ...updated, tests: JSON.parse(updated.tests || '[]') } });
}));

// POST /labs/orders/:id/results — add lab results (doctor/admin only)
r.post('/orders/:id/results', requireAuth, requireRole('doctor', 'admin'), asyncH(async (req, res) => {
  const order = await prisma.labOrder.findUnique({ where: { id: req.params.id } });
  if (!order) throw httpError(404, 'Lab order not found');

  if (order.status === 'cancelled') throw httpError(400, 'Cannot add results to cancelled order');

  const body = labResultSchema.parse(req.body);

  const result = await prisma.labResult.create({
    data: {
      labOrderId: order.id,
      ...body,
      resultedAt: new Date(),
    },
  });

  // Update order status to completed if all tests have results
  const orderedTests = JSON.parse(order.tests || '[]');
  const resultsCount = await prisma.labResult.count({ where: { labOrderId: order.id } });
  if (resultsCount >= orderedTests.length && order.status !== 'completed') {
    await prisma.labOrder.update({
      where: { id: order.id },
      data: { status: 'completed', resultedAt: new Date() },
    });
  }

  // Notify patient
  notify.labResultReady(order.userId, {
    testName: result.testName,
    resultUrl: `/labs/orders/${order.id}`,
  }).catch(() => {});

  await audit(req.user.id, 'LAB_RESULT_CREATE', `LabResult:${result.id}`, req, { labOrderId: order.id });
  res.status(201).json({ result });
}));

// GET /labs/results — list lab results for current user
r.get('/results', requireAuth, asyncH(async (req, res) => {
  const where = ['doctor', 'admin'].includes(req.user.role)
    ? (req.query.patientId ? { labOrder: { userId: req.query.patientId } } : {})
    : { labOrder: { userId: req.user.id } };

  const results = await prisma.labResult.findMany({
    where,
    include: {
      labOrder: {
        include: {
          provider: { select: { name: true, specialty: true } },
        },
      },
    },
    orderBy: { resultedAt: 'desc' },
  });

  await audit(req.user.id, 'LAB_RESULT_READ', 'LabResult:*', req, { count: results.length });
  res.json({ results });
}));

export default r;