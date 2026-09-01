import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';
import { notify } from '../services/integrations.js';
import crypto from 'node:crypto';

const r = Router();

const videoCallSchema = z.object({
  appointmentId: z.string().min(1),
});

// POST /video-calls — create/join a video call for an appointment
r.post('/', requireAuth, asyncH(async (req, res) => {
  const body = videoCallSchema.parse(req.body);

  const appointment = await prisma.appointment.findUnique({
    where: { id: body.appointmentId },
    include: { provider: true, patient: true },
  });

  if (!appointment) throw httpError(404, 'Appointment not found');
  if (appointment.mode !== 'Video visit') throw httpError(400, 'Appointment is not a video visit');
  if (!['Confirmed', 'Pending'].includes(appointment.status)) {
    throw httpError(400, 'Appointment must be confirmed or pending');
  }

  const isPatient = appointment.patientId === req.user.id;
  const isProvider = appointment.providerId === req.user.id;
  const isAdmin = req.user.role === 'admin';

  if (!isPatient && !isProvider && !isAdmin) {
    throw httpError(403, 'Not authorized for this appointment');
  }

  // Check if video call already exists
  let videoCall = await prisma.videoCall.findUnique({
    where: { appointmentId: body.appointmentId },
    include: { appointment: true, provider: true, patient: true },
  });

  if (!videoCall) {
    // Create new video call
    const roomName = `medilink-${appointment.id}-${crypto.randomBytes(8).toString('hex')}`;
    videoCall = await prisma.videoCall.create({
      data: {
        appointmentId: appointment.id,
        roomName,
        providerId: appointment.providerId,
        patientId: appointment.patientId,
        status: 'waiting',
      },
      include: { appointment: true, provider: true, patient: true },
    });

    // Notify both parties
    notify.appointmentRescheduled(appointment.patientId, {
      provider: appointment.provider.name,
      date: appointment.date,
      time: appointment.time,
    }).catch(() => {});
  }

  // Generate token for the room (in production, use a proper WebRTC token service like Twilio Video, LiveKit, etc.)
  const token = generateVideoToken(videoCall.roomName, req.user.id, isProvider ? 'provider' : 'patient');

  await audit(req.user.id, 'VIDEO_CALL_JOIN', `VideoCall:${videoCall.id}`, req, { appointmentId: appointment.id });
  res.json({ videoCall, token });
}));

// GET /video-calls/:appointmentId — get video call details
r.get('/:appointmentId', requireAuth, asyncH(async (req, res) => {
  const appointment = await prisma.appointment.findUnique({
    where: { id: req.params.appointmentId },
  });

  if (!appointment) throw httpError(404, 'Appointment not found');

  const isPatient = appointment.patientId === req.user.id;
  const isProvider = appointment.providerId === req.user.id;
  const isAdmin = req.user.role === 'admin';

  if (!isPatient && !isProvider && !isAdmin) {
    throw httpError(403, 'Not authorized');
  }

  const videoCall = await prisma.videoCall.findUnique({
    where: { appointmentId: req.params.appointmentId },
    include: { provider: true, patient: true },
  });

  if (!videoCall) {
    // Return info for creating a call
    return res.json({ videoCall: null, appointment });
  }

  await audit(req.user.id, 'VIDEO_CALL_VIEW', `VideoCall:${videoCall.id}`, req);
  res.json({ videoCall });
}));

// PATCH /video-calls/:id — update video call status (provider/admin)
r.patch('/:id', requireAuth, requireRole('doctor', 'admin'), asyncH(async (req, res) => {
  const videoCall = await prisma.videoCall.findUnique({ where: { id: req.params.id } });
  if (!videoCall) throw httpError(404, 'Video call not found');

  if (videoCall.providerId !== req.user.id && req.user.role !== 'admin') {
    throw httpError(403, 'Not your video call');
  }

  const body = z.object({
    status: z.enum(['waiting', 'active', 'ended', 'failed']).optional(),
    duration: z.number().int().min(0).optional(),
    recordingUrl: z.string().url().optional().nullable(),
    notes: z.string().max(1000).optional().nullable(),
  }).parse(req.body);

  const updateData = { ...body };
  if (body.status === 'active' && !videoCall.startedAt) {
    updateData.startedAt = new Date();
  }
  if (body.status === 'ended' && !videoCall.endedAt) {
    updateData.endedAt = new Date();
    if (videoCall.startedAt) {
      updateData.duration = Math.floor((new Date() - videoCall.startedAt) / 1000);
    }
  }

  const updated = await prisma.videoCall.update({
    where: { id: videoCall.id },
    data: updateData,
    include: { provider: true, patient: true },
  });

  await audit(req.user.id, 'VIDEO_CALL_UPDATE', `VideoCall:${videoCall.id}`, req, body);
  res.json({ videoCall: updated });
}));

// GET /video-calls — list video calls for current user
r.get('/', requireAuth, asyncH(async (req, res) => {
  const where = req.user.role === 'doctor'
    ? { providerId: req.user.id }
    : req.user.role === 'admin'
      ? {}
      : { patientId: req.user.id };

  if (req.query.status) where.status = req.query.status;

  const videoCalls = await prisma.videoCall.findMany({
    where,
    include: {
      appointment: { select: { date: true, time: true, status: true } },
      provider: { select: { name: true, specialty: true } },
      patient: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  await audit(req.user.id, 'VIDEO_CALL_LIST', 'VideoCall:*', req, { count: videoCalls.length });
  res.json({ videoCalls });
}));

// Helper: Generate a simple video token (replace with proper WebRTC token service in production)
function generateVideoToken(roomName, userId, role) {
  const payload = {
    room: roomName,
    userId,
    role,
    permissions: {
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    },
    exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour
  };
  // In production, sign with a proper JWT secret and use a WebRTC SFU like LiveKit, mediasoup, etc.
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

export default r;