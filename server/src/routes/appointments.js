import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';
import { notify } from '../services/integrations.js';

const r = Router();
const STATUSES = ['Pending', 'Confirmed', 'Rescheduled', 'Completed', 'Cancelled'];

const bookSchema = z.object({
  providerId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  mode: z.enum(['Video visit', 'In-person']).default('Video visit'),
  reason: z.string().max(140).optional(),
});

r.use(requireAuth);

// POST /appointments — double-booking guard + confirmation notifications.
r.post('/', asyncH(async (req, res) => {
  const body = bookSchema.parse(req.body);
  const provider = await prisma.provider.findUnique({ where: { id: body.providerId } });
  if (!provider) throw httpError(404, 'Provider not found');

  const clash = await prisma.appointment.findFirst({
    where: { providerId: body.providerId, date: body.date, time: body.time, status: { not: 'Cancelled' } },
  });
  if (clash) throw httpError(409, 'That slot was just taken — pick another time.');

  const appt = await prisma.appointment.create({
    data: { patientId: req.user.id, ...body },
    include: { provider: true },
  });

  // Fire-and-forget notifications: care delivery never blocks on SMTP/SMS.
  notify.bookingConfirmed(req.user.id, { provider: provider.name, date: body.date, time: body.time, mode: body.mode })
    .catch((e) => console.error('[notify]', e.message));

  // Flagged-screening nudge: if the patient's latest scan was abnormal, attach context.
  const lastScan = await prisma.screening.findFirst({
    where: { userId: req.user.id, flagged: true }, orderBy: { createdAt: 'desc' },
  });

  await audit(req.user.id, 'APPT_CREATE', `Appointment:${appt.id}`, req, { date: body.date, time: body.time });
  res.status(201).json({ appointment: appt, relatedFlaggedScreening: lastScan ? { id: lastScan.id, hb: lastScan.hb, level: lastScan.level } : null });
}));

// GET /appointments — patients see their own; doctors/admin see all (role-scoped query).
r.get('/', asyncH(async (req, res) => {
  const where = ['doctor', 'admin'].includes(req.user.role)
    ? (req.query.patientId ? { patientId: req.query.patientId } : {})
    : { patientId: req.user.id };
  const appointments = await prisma.appointment.findMany({
    where, orderBy: [{ date: 'desc' }, { time: 'asc' }],
    include: { provider: { select: { name: true, specialty: true } } },
  });
  await audit(req.user.id, 'APPT_READ', 'Appointment:*', req, { count: appointments.length });
  res.json({ appointments });
}));

// PATCH /appointments/:id — reschedule (owner) or set status (admin).
r.patch('/:id', asyncH(async (req, res) => {
  const appt = await prisma.appointment.findUnique({ where: { id: req.params.id } });
  if (!appt) throw httpError(404, 'Appointment not found');

  const isOwner = appt.patientId === req.user.id;
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) throw httpError(403, 'Forbidden');

  const body = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    status: z.enum(STATUSES).optional(),
  }).parse(req.body);
  if (body.status && !isAdmin && !['Cancelled'].includes(body.status)) {
    throw httpError(403, 'Only admins can set arbitrary statuses; patients may cancel.');
  }

  const oldDate = appt.date;
  const oldTime = appt.time;
  const provider = await prisma.provider.findUnique({ where: { id: appt.providerId } });

  const updated = await prisma.appointment.update({
    where: { id: appt.id },
    data: { ...body, ...(body.date || body.time ? { status: body.status ?? 'Rescheduled' } : {}) },
  });

  await audit(req.user.id, isOwner ? 'APPT_RESCHEDULE' : 'APPT_ADMIN_UPDATE', `Appointment:${appt.id}`, req, body);

  // Real-time notifications
  if (body.date || body.time) {
    notify.appointmentRescheduled(appt.patientId, { provider: provider?.name, date: body.date || oldDate, time: body.time || oldTime })
      .catch((e) => console.error('[notify]', e.message));
  } else if (body.status === 'Cancelled') {
    notify.appointmentCancelled(appt.patientId, { provider: provider?.name, date: oldDate, time: oldTime })
      .catch((e) => console.error('[notify]', e.message));
  }

  res.json({ appointment: updated });
}));

// DELETE /appointments/:id — soft cancel keeps history intact (audit-friendly).
r.delete('/:id', asyncH(async (req, res) => {
  const appt = await prisma.appointment.findUnique({ where: { id: req.params.id } });
  if (!appt) throw httpError(404, 'Not found');
  if (appt.patientId !== req.user.id && req.user.role !== 'admin') throw httpError(403, 'Forbidden');

  const provider = await prisma.provider.findUnique({ where: { id: appt.providerId } });
  await prisma.appointment.update({ where: { id: appt.id }, data: { status: 'Cancelled' } });
  await audit(req.user.id, 'APPT_CANCEL', `Appointment:${appt.id}`, req);

  notify.appointmentCancelled(appt.patientId, { provider: provider?.name, date: appt.date, time: appt.time })
    .catch((e) => console.error('[notify]', e.message));

  res.json({ ok: true });
}));

// GET /appointments/today/count — ops dashboard widget.
r.get('/today/count', requireRole('admin'), asyncH(async (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  res.json({ count: await prisma.appointment.count({ where: { date: today, status: { not: 'Cancelled' } } }) });
}));

export default r;
