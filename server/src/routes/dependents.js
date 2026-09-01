import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';

const r = Router();
r.use(requireAuth);

const dependentSchema = z.object({
  name: z.string().min(1).max(100),
  relationship: z.enum(['child', 'parent', 'spouse', 'other']),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  bloodGroup: z.string().optional().nullable(),
  allergies: z.string().max(500).optional().nullable(),
  medications: z.string().max(500).optional().nullable(),
  conditions: z.string().max(500).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  avatarUrl: z.string().url().optional().nullable(),
});

// POST /dependents — add a dependent
r.post('/', asyncH(async (req, res) => {
  const body = dependentSchema.parse(req.body);
  const dependent = await prisma.dependent.create({
    data: { userId: req.user.id, ...body },
  });
  await audit(req.user.id, 'DEPENDENT_CREATE', `Dependent:${dependent.id}`, req, body);
  res.status(201).json({ dependent });
}));

// GET /dependents — list all dependents for current user
r.get('/', asyncH(async (req, res) => {
  const dependents = await prisma.dependent.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
  });
  await audit(req.user.id, 'DEPENDENT_READ', 'Dependent:*', req, { count: dependents.length });
  res.json({ dependents });
}));

// GET /dependents/:id — get a specific dependent
r.get('/:id', asyncH(async (req, res) => {
  const dependent = await prisma.dependent.findUnique({ where: { id: req.params.id } });
  if (!dependent) throw httpError(404, 'Dependent not found');
  if (dependent.userId !== req.user.id && req.user.role !== 'admin') throw httpError(403, 'Forbidden');
  await audit(req.user.id, 'DEPENDENT_READ', `Dependent:${dependent.id}`, req);
  res.json({ dependent });
}));

// PATCH /dependents/:id — update a dependent
r.patch('/:id', asyncH(async (req, res) => {
  const dependent = await prisma.dependent.findUnique({ where: { id: req.params.id } });
  if (!dependent) throw httpError(404, 'Dependent not found');
  if (dependent.userId !== req.user.id && req.user.role !== 'admin') throw httpError(403, 'Forbidden');

  const body = dependentSchema.partial().parse(req.body);
  const updated = await prisma.dependent.update({
    where: { id: dependent.id },
    data: body,
  });
  await audit(req.user.id, 'DEPENDENT_UPDATE', `Dependent:${dependent.id}`, req, body);
  res.json({ dependent: updated });
}));

// DELETE /dependents/:id — delete a dependent
r.delete('/:id', asyncH(async (req, res) => {
  const dependent = await prisma.dependent.findUnique({ where: { id: req.params.id } });
  if (!dependent) throw httpError(404, 'Dependent not found');
  if (dependent.userId !== req.user.id && req.user.role !== 'admin') throw httpError(403, 'Forbidden');
  await prisma.dependent.delete({ where: { id: dependent.id } });
  await audit(req.user.id, 'DEPENDENT_DELETE', `Dependent:${dependent.id}`, req);
  res.json({ ok: true });
}));

export default r;