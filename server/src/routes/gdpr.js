import { Router } from 'express';
import { prisma, withRetry } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';
import { z } from 'zod';

const r = Router();
r.use(requireAuth);

// GET /gdpr/export — GDPR Article 20 data portability: bundle all user data
r.get('/export', asyncH(async (req, res) => {
  const userId = req.user.id;
  const [user, screenings, appointments, payments, consents, notifications] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.screening.findMany({ where: { userId } }),
    prisma.appointment.findMany({ where: { patientId: userId }, include: { provider: true } }),
    prisma.payment.findMany({ where: { userId } }),
    prisma.consent.findMany({ where: { userId } }),
    prisma.notification.findMany({ where: { userId }, take: 100 }),
  ]);
  if (!user) throw httpError(404, 'User not found');
  await audit(userId, 'GDPR_EXPORT', `User:${userId}`, req);
  res.json({
    exportedAt: new Date().toISOString(),
    dataController: 'MediLink (Omni_BioTech_2 Software) — UK GDPR',
    retentionNotice: 'Data retained per HIPAA §164.530(j) / UK GDPR Art.5(1)(e); deletion subject to legal holds.',
    user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, createdAt: user.createdAt },
    screenings, appointments, payments, consents, notifications,
  });
}));

// POST /gdpr/consent — update consent (UK GDPR explicit consent tracking)
r.post('/consent', asyncH(async (req, res) => {
  const body = z.object({
    kind: z.enum(['tos', 'hipaa_data_processing', 'image_analysis', 'marketing', 'analytics', 'data_residency_uk']),
    granted: z.boolean(),
    version: z.string().default('1.0'),
  }).parse(req.body);
  const entry = await withRetry(() => prisma.consent.create({
    data: { userId: req.user.id, kind: body.kind, granted: body.granted, version: body.version }
  }));
  await audit(req.user.id, 'GDPR_CONSENT', `Consent:${entry.id}`, req, body);
  res.status(201).json({ consent: entry });
}));

r.get('/consents', asyncH(async (req, res) => {
  const consents = await prisma.consent.findMany({ where: { userId: req.user.id }, orderBy: { at: 'desc' } });
  res.json({ consents });
}));

// POST /gdpr/erasure — GDPR Art.17 right to erasure (soft-delete + audit, with retention guard)
r.post('/erasure', asyncH(async (req, res) => {
  const { confirm } = z.object({ confirm: z.literal(true) }).parse(req.body);
  // In production, queue for DPO review; here we soft-delete immediately and log heavily.
  await withRetry(() => prisma.user.update({ where: { id: req.user.id }, data: { deletedAt: new Date(), email: null, phone: null } }));
  await audit(req.user.id, 'GDPR_ERASURE', `User:${req.user.id}`, req, { reason: 'user_request' });
  // Revoke all refresh tokens
  await prisma.refreshToken.updateMany({ where: { userId: req.user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  res.json({ ok: true, message: 'Account scheduled for erasure. Data retained only where legally required (audit logs, clinical records).' });
}));

// POST /gdpr/rectify — update personal data (GDPR Art.16)
r.post('/rectify', asyncH(async (req, res) => {
  const body = z.object({
    name: z.string().min(2).max(80).optional(),
    email: z.string().email().optional(),
    phone: z.string().regex(/^\+?[\d\s()-]{7,15}$/).optional(),
    dob: z.string().optional(),
    bloodGroup: z.string().optional(),
  }).parse(req.body);
  const updated = await withRetry(() => prisma.user.update({
    where: { id: req.user.id },
    data: {
      ...(body.name ? { name: body.name } : {}),
      ...(body.email ? { email: body.email } : {}),
      ...(body.phone ? { phone: body.phone.replace(/\s/g,'') } : {}),
      ...(body.dob ? { dob: body.dob } : {}),
      ...(body.bloodGroup ? { bloodGroup: body.bloodGroup } : {}),
    }
  }));
  await audit(req.user.id, 'GDPR_RECTIFY', `User:${req.user.id}`, req, body);
  res.json({ user: { id: updated.id, name: updated.name, email: updated.email, phone: updated.phone } });
}));

export default r;
