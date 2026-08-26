import { Router } from 'express';
import { prisma, withRetry } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';
import { z } from 'zod';

const r = Router();

// All sync requires auth, but status probe allows cheap check without auth for service-worker
r.get('/status', asyncH(async (req, res) => {
  res.json({ ok: true, online: true, ts: new Date().toISOString(), version: 1 });
}));

r.use(requireAuth);

// POST /sync/push — offline-first batch sync: client sends queued ops created while offline
// Supports UK low-connectivity: idempotent, handles duplicates, returns per-op results
const opSchema = z.object({
  clientId: z.string().min(1), // id generated client-side for idempotency
  kind: z.enum(['screening', 'appointment_create', 'appointment_cancel', 'appointment_reschedule']),
  payload: z.any(),
  createdAt: z.string().optional(),
});

r.post('/push', asyncH(async (req, res) => {
  const ops = z.array(opSchema).parse(req.body?.ops ?? req.body);
  const results = [];
  for (const op of ops) {
    try {
      const result = await processOp(req.user.id, op);
      results.push({ clientId: op.clientId, ok: true, result });
    } catch (e) {
      results.push({ clientId: op.clientId, ok: false, error: e.message || 'Failed', status: e.status || 500 });
    }
  }
  await audit(req.user.id, 'SYNC_PUSH', `Sync:${ops.length}`, req, { count: ops.length, ok: results.filter(x=>x.ok).length });
  res.json({ results });
}));

async function processOp(userId, op) {
  if (op.kind === 'screening') {
    const hb = Number(op.payload.hb);
    if (Number.isNaN(hb)) throw httpError(400, 'Invalid hb');
    // idempotency: if clientId already exists as Screening.id, skip
    const existing = await prisma.screening.findUnique({ where: { id: op.clientId } }).catch(()=>null);
    if (existing) return { screening: existing, deduped: true };
    const band = hb >= 12 ? ['No anemia', false] : hb >= 10 ? ['Mild anemia', true] : hb >= 8 ? ['Moderate anemia', true] : ['Severe anemia', true];
    const screening = await withRetry(() => prisma.screening.create({
      data: {
        id: op.clientId,
        userId,
        hb,
        level: band[0],
        flagged: band[1],
        confidence: Number(op.payload.confidence) || 80,
        region: String(op.payload.region || 'eyelid').toLowerCase().replace('lower eyelid','eyelid').replace('fingernail beds','nail').replace('skin crease','skin'),
        deviceMeta: String(op.payload.deviceMeta || '').slice(0,200) || null,
      }
    }));
    return { screening };
  }
  if (op.kind === 'appointment_create') {
    const { providerId, date, time, mode, reason } = op.payload;
    const existing = await prisma.appointment.findUnique({ where: { id: op.clientId } }).catch(()=>null);
    if (existing) return { appointment: existing, deduped: true };
    const provider = await prisma.provider.findUnique({ where: { id: providerId } });
    if (!provider) throw httpError(404, 'Provider not found');
    const clash = await prisma.appointment.findFirst({ where: { providerId, date, time, status: { not: 'Cancelled' } } });
    if (clash) throw httpError(409, 'Slot taken');
    const appt = await withRetry(() => prisma.appointment.create({
      data: { id: op.clientId, patientId: userId, providerId, date, time, mode: mode || 'Video visit', reason: reason?.slice(0,140), status: 'Pending' },
      include: { provider: true },
    }));
    return { appointment: appt };
  }
  if (op.kind === 'appointment_cancel') {
    const appt = await prisma.appointment.findUnique({ where: { id: op.payload.appointmentId } });
    if (!appt) throw httpError(404, 'Not found');
    if (appt.patientId !== userId) throw httpError(403, 'Forbidden');
    await withRetry(() => prisma.appointment.update({ where: { id: appt.id }, data: { status: 'Cancelled' } }));
    return { cancelled: appt.id };
  }
  if (op.kind === 'appointment_reschedule') {
    const appt = await prisma.appointment.findUnique({ where: { id: op.payload.appointmentId } });
    if (!appt) throw httpError(404, 'Not found');
    if (appt.patientId !== userId) throw httpError(403, 'Forbidden');
    const clash = await prisma.appointment.findFirst({ where: { providerId: appt.providerId, date: op.payload.date, time: op.payload.time, status: { not: 'Cancelled' } } });
    if (clash) throw httpError(409, 'Slot taken');
    const updated = await withRetry(() => prisma.appointment.update({ where: { id: appt.id }, data: { date: op.payload.date, time: op.payload.time, status: 'Rescheduled' } }));
    return { appointment: updated };
  }
  throw httpError(400, `Unknown op kind: ${op.kind}`);
}

// GET /sync/pull?since=ISO — get changes since timestamp for offline cache hydration
r.get('/pull', asyncH(async (req, res) => {
  const since = req.query.since ? new Date(String(req.query.since)) : new Date(0);
  const [screenings, appointments] = await Promise.all([
    prisma.screening.findMany({ where: { userId: req.user.id, createdAt: { gt: since } }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.appointment.findMany({ where: { patientId: req.user.id, createdAt: { gt: since } }, orderBy: { createdAt: 'desc' }, take: 200, include: { provider: { select: { name: true, specialty: true } } } }),
  ]);
  res.json({ screenings, appointments, serverTime: new Date().toISOString() });
}));

export default r;
