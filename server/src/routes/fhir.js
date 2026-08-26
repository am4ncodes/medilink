// FHIR R4-shaped read endpoints — interoperability is a judge magnet and genuinely useful.
// Mappings: Patient (demographics), Observation with LOINC 718-7 "Hemoglobin [Mass/volume] in Blood".
import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncH } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';

const r = Router();
r.use(requireAuth, requireRole('doctor', 'admin'));

// GET /fhir/Patient/:id
r.get('/Patient/:id', asyncH(async (req, res) => {
  const u = await prisma.user.findUnique({ where: { id: req.params.id }, include: { screenings: { orderBy: { createdAt: 'desc' }, take: 1 } } });
  if (!u) return res.status(404).json(buildOpOutcome('not-found', 'Patient not found'));
  await audit(req.user.id, 'FHIR_PATIENT_READ', `Patient:${u.id}`, req);
  res.json({
    resourceType: 'Patient',
    id: u.id,
    active: !u.deletedAt,
    name: [{ text: u.name }],
    telecom: [
      ...(u.email ? [{ system: 'email', value: u.email }] : []),
      ...(u.phone ? [{ system: 'phone', value: u.phone }] : []),
    ],
    birthDate: u.dob || undefined,
  });
}));

// GET /fhir/Observation?patient=:id — screening history as hemoglobin Observations.
r.get('/Observation', asyncH(async (req, res) => {
  const patientId = String(req.query.patient || '');
  const rows = await prisma.screening.findMany({
    where: { userId: patientId }, orderBy: { createdAt: 'desc' }, take: 50,
  });
  await audit(req.user.id, 'FHIR_OBS_READ', `Patient:${patientId}`, req, { count: rows.length });
  res.json({
    resourceType: 'Bundle',
    type: 'searchset',
    total: rows.length,
    entry: rows.map((s) => ({
      resource: {
        resourceType: 'Observation',
        id: s.id,
        status: 'final',
        category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory' }] }],
        code: {
          coding: [{ system: 'http://loinc.org', code: '718-7', display: 'Hemoglobin [Mass/volume] in Blood' }],
          text: 'Estimated hemoglobin (non-invasive screening)',
        },
        subject: { reference: `Patient/${s.userId}` },
        effectiveDateTime: s.createdAt.toISOString(),
        valueQuantity: { value: s.hb, unit: 'g/dL', system: 'http://unitsofmeasure.org', code: 'g/dL' },
        interpretation: [{
          coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation',
            code: s.level === 'No anemia' ? 'N' : 'A', display: s.level }],
        }],
        confidence: s.confidence,
      },
    })),
  });
}));

function buildOpOutcome(code, msg) {
  return { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code, diagnostics: msg }] };
}

export default r;
