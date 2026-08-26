import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';

const r = Router();

// Server-side banding — the clinical source of truth lives HERE, never in the client.
const bandFor = (hb) =>
  hb >= 12 ? ['No anemia', false] :
  hb >= 10 ? ['Mild anemia', true] :
  hb >= 8  ? ['Moderate anemia', true] : ['Severe anemia', true];

const createSchema = z.object({
  hb: z.number().min(3).max(20),
  confidence: z.number().int().min(0).max(100),
  region: z.enum(['eyelid', 'nail', 'skin']),
  deviceMeta: z.string().max(200).optional(),
});

r.use(requireAuth);

// POST /screenings — record a screening. Banding + flagging decided server-side.
r.post('/', asyncH(async (req, res) => {
  const body = createSchema.parse(req.body);
  const [level, flagged] = bandFor(body.hb);
  const screening = await prisma.screening.create({
    data: {
      userId: req.user.id, hb: body.hb, level, flagged, confidence: body.confidence,
      region: body.region, deviceMeta: body.deviceMeta,
    },
  });
  await audit(req.user.id, 'SCREENING_CREATE', `Screening:${screening.id}`, req, { hb: body.hb, level });
  res.status(201).json({ screening });
}));

// GET /screenings/mine
r.get('/mine', asyncH(async (req, res) => {
  const screenings = await prisma.screening.findMany({
    where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 100,
  });
  await audit(req.user.id, 'SCREENING_READ', `User:${req.user.id}`, req, { count: screenings.length });
  res.json({ screenings });
}));

// GET /screenings/stats — program-level analytics (admin only).
r.get('/stats', requireRole('admin'), asyncH(async (_req, res) => {
  const [total, avg, flagged] = await Promise.all([
    prisma.screening.count(),
    prisma.screening.aggregate({ _avg: { hb: true } }),
    prisma.screening.count({ where: { flagged: true } }),
  ]);
  const byLevel = await prisma.screening.groupBy({ by: ['level'], _count: true });
  res.json({ total, avgHb: avg._avg.hb ?? null, flagged, flagPct: total ? Math.round(flagged / total * 100) : 0, byLevel });
}));

// GET /screenings/:id — owner or admin/doctor only (IDOR protection).
r.get('/:id', asyncH(async (req, res) => {
  const s = await prisma.screening.findUnique({ where: { id: req.params.id }, include: { user: { select: { name: true } } } });
  if (!s) throw httpError(404, 'Screening not found');
  if (s.userId !== req.user.id && !['admin', 'doctor'].includes(req.user.role)) throw httpError(403, 'Forbidden');
  await audit(req.user.id, 'SCREENING_READ', `Screening:${s.id}`, req);
  res.json({ screening: s });
}));

export default r;
