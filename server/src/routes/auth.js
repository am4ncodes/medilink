import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { signAccess, requireAuth } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit, maskPhone, maskEmail } from '../services/audit.js';
import { notify } from '../services/integrations.js';

const r = Router();

const REFRESH_DAYS = 30;
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// ── Rate limits: auth endpoints get the strictest budgets ──────────
const otpLimiter = rateLimit({ windowMs: 15 * 60_000, max: 5, message: { error: 'Too many OTP requests. Try again later.' } });
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, max: 20 });

// ── Refresh token lifecycle ────────────────────────────────────────
async function issueRefresh(userId, userAgent, existingFamily = null) {
  const token = crypto.randomBytes(48).toString('base64url');
  const family = existingFamily || crypto.randomUUID();
  await prisma.refreshToken.create({
    data: {
      userId, tokenHash: sha256(token), family, userAgent: userAgent?.slice(0, 250),
      expiresAt: new Date(Date.now() + REFRESH_DAYS * 864e5),
    },
  });
  return token;
}

// POST /auth/token/refresh — ROTATING refresh tokens with reuse detection:
// presenting an already-rotated token means it leaked → nuke the whole family.
r.post('/token/refresh', asyncH(async (req, res) => {
  const presented = req.body?.refreshToken;
  if (!presented) throw httpError(400, 'refreshToken required');
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(presented) }, include: { user: true } });

  if (!row || row.expiresAt < new Date() || row.revokedAt) {
    if (row?.revokedAt) {
      // Reuse of a rotated token → assume theft, revoke the family (3 AM war story built in).
      await prisma.refreshToken.updateMany({ where: { family: row.family, revokedAt: null }, data: { revokedAt: new Date() } });
      await audit(row.userId, 'AUTH_REFRESH_REUSE_DETECTED', `RefreshToken:${row.family}`, req);
    }
    throw httpError(401, 'Invalid refresh token');
  }

  await prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
  const refreshToken = await issueRefresh(row.userId, req.headers['user-agent'], row.family);
  await audit(row.userId, 'AUTH_REFRESH', `User:${row.userId}`, req);
  res.json({ accessToken: signAccess(row.user), refreshToken });
}));

// POST /auth/register
const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(72),
  role: z.enum(['patient', 'doctor', 'admin']).default('patient'),
});
r.post('/register', asyncH(async (req, res) => {
  const body = registerSchema.parse(req.body);
  const exists = await prisma.user.findUnique({ where: { email: body.email } });
  if (exists) throw httpError(409, 'An account with this email already exists.');
  const user = await prisma.user.create({
    data: { name: body.name, email: body.email, passwordHash: await bcrypt.hash(body.password, 12), role: body.role },
  });
  await prisma.consent.create({ data: { userId: user.id, kind: 'tos', granted: true } });
  await audit(user.id, 'USER_REGISTER', `User:${user.id}`, req, { role: body.role });
  res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, accessToken: signAccess(user), refreshToken: await issueRefresh(user.id, req.headers['user-agent']) });
}));

// POST /auth/login
r.post('/login', loginLimiter, asyncH(async (req, res) => {
  const { email, password } = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  // Constant-ish response regardless of which factor failed — no account enumeration.
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    await audit(null, 'LOGIN_FAIL', `email:${maskEmail(email)}`, req);
    throw httpError(401, 'Invalid credentials.');
  }
  await audit(user.id, 'LOGIN_SUCCESS', `User:${user.id}`, req);
  res.json({ user: pickUser(user), accessToken: signAccess(user), refreshToken: await issueRefresh(user.id, req.headers['user-agent']) });
}));

// POST /auth/google — Firebase ID-token bridge.
// Mock mode: accepts {email,name} directly so the flow demos without Firebase project setup.
// Live mode: exchange idToken against Google's Identity Toolkit lookup endpoint.
r.post('/google', asyncH(async (req, res) => {
  const { idToken, email: demoEmail, name: demoName } = req.body ?? {};

  let email, name, firebaseUid;
  if (config.mockMode.firebase) {
    if (!demoEmail) throw httpError(400, 'Provide idToken (prod) or email+name (mock mode).');
    email = demoEmail; name = demoName || demoEmail.split('@')[0]; firebaseUid = `mock:${demoEmail}`;
  } else {
    const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${config.firebase.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!lookup.ok) throw httpError(401, 'Invalid Google/Firebase token.');
    const { users: [acct] } = await lookup.json();
    email = acct.email; name = acct.displayName || acct.email; firebaseUid = acct.localId;
  }

  let user = await prisma.user.findFirst({ where: { OR: [{ email }, { firebaseUid }] } });
  if (!user) {
    user = await prisma.user.create({ data: { name, email, role: 'patient', authProvider: 'google', firebaseUid } });
    await prisma.consent.create({ data: { userId: user.id, kind: 'tos', granted: true } });
  }
  await audit(user.id, 'LOGIN_GOOGLE', `User:${user.id}`, req);
  res.json({ user: pickUser(user), accessToken: signAccess(user), refreshToken: await issueRefresh(user.id, req.headers['user-agent']) });
}));

// POST /auth/otp/request — SMS login for accessibility (no smartphone? still works).
r.post('/otp/request', otpLimiter, asyncH(async (req, res) => {
  const phone = z.string().regex(/^\+?[\d\s()-]{7,15}$/).parse(req.body?.phone).replace(/\s/g, '');
  // Per-phone throttle on top of per-IP limiter (shared phones are a real screening scenario).
  const recent = await prisma.otpCode.count({ where: { phone, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
  if (recent >= 4) throw httpError(429, 'Too many codes for this number. Wait an hour.');

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await prisma.otpCode.create({
    data: { phone, codeHash: await bcrypt.hash(code, 10), expiresAt: new Date(Date.now() + 10 * 60_000) },
  });
  const existing = await prisma.user.findUnique({ where: { phone } });
  const userId = existing?.id ?? null;
  await notify.otpSent(userId, phone, code); // mocked or live Twilio
  await audit(userId, 'AUTH_OTP_SENT', `phone:${maskPhone(phone)}`, req);
  res.json({
    sent: true,
    // Dev convenience only — never expose in production builds.
    devCode: config.nodeEnv !== 'production' && config.mockMode.twilio ? code : undefined,
  });
}));

// POST /auth/otp/verify — verifies code, auto-provisions first-time users (passwordless).
r.post('/otp/verify', otpLimiter, asyncH(async (req, res) => {
  const phone = z.string().parse(req.body?.phone).replace(/\s/g, '');
  const code = z.string().regex(/^\d{6}$/).parse(req.body?.code);

  const otp = await prisma.otpCode.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!otp) { await audit(null, 'AUTH_OTP_FAIL', `phone:${maskPhone(phone)}`, req, { reason: 'expired' }); throw httpError(401, 'Code expired — request a new one.'); }
  if (otp.attempts >= 5) throw httpError(429, 'Too many attempts. Request a new code.');

  if (!(await bcrypt.compare(code, otp.codeHash))) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    await audit(null, 'AUTH_OTP_FAIL', `phone:${maskPhone(phone)}`, req, { reason: 'mismatch' });
    throw httpError(401, 'Incorrect code.');
  }
  await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });

  let user = await prisma.user.findUnique({ where: { phone } });
  if (!user) {
    user = await prisma.user.create({ data: { name: `Member ${phone.slice(-4)}`, phone, role: 'patient', authProvider: 'sms' } });
    await prisma.consent.create({ data: { userId: user.id, kind: 'tos', granted: true } });
  }
  await audit(user.id, 'LOGIN_SMS', `User:${user.id}`, req);
  res.json({ user: pickUser(user), accessToken: signAccess(user), refreshToken: await issueRefresh(user.id, req.headers['user-agent']) });
}));

// POST /auth/logout — revoke the presented refresh token.
r.post('/logout', asyncH(async (req, res) => {
  const rt = req.body?.refreshToken;
  if (rt) await prisma.refreshToken.updateMany({ where: { tokenHash: sha256(rt), revokedAt: null }, data: { revokedAt: new Date() } });
  res.json({ ok: true });
}));

// GET /auth/me
r.get('/me', requireAuth, asyncH(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  res.json({ user: pickUser(user) });
}));

function pickUser(u) {
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role };
}

export default r;
