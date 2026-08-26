import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncH, httpError } from '../middleware/errorHandler.js';
import { audit } from '../services/audit.js';

const r = Router();

const PLANS = {
  starter: { amountCents: 0, label: 'Starter' },
  practice: { amountCents: 7900 * 12 * (1 - 0.17) | 0, label: 'Practice (annual)' },
  enterprise: { amountCents: 24900 * 12 * (1 - 0.17) | 0, label: 'Enterprise (annual)' },
};

const billingLimiter = rateLimit({ windowMs: 60_000, max: 10 });

// Webhook must be unauthenticated — Stripe calls it without a user token.
// Must be registered BEFORE the auth middleware.
r.post('/webhook', express.json({ type: '*/*' }), asyncH(async (req, res) => {
  const evt = req.body;
  if (evt?.type === 'checkout.session.completed') {
    const pid = evt.data?.object?.client_reference_id;
    if (pid) await prisma.payment.updateMany({ where: { id: pid }, data: { status: 'paid' } });
    await audit(null, 'BILLING_PAID', `Payment:${pid}`, req);
  }
  res.json({ received: true });
}));

r.use(requireAuth, billingLimiter);

// POST /billing/checkout — creates a Stripe Checkout Session when keys exist,
// otherwise returns a mock session so the demo flow completes end-to-end.
r.post('/checkout', asyncH(async (req, res) => {
  const { plan } = z.object({ plan: z.enum(Object.keys(PLANS)) }).parse(req.body);
  const p = PLANS[plan];

  const payment = await prisma.payment.create({
    data: { userId: req.user.id, plan, amountCents: p.amountCents },
  });

  if (config.mockMode.stripe) {
    console.log(`[MOCK STRIPE] ${req.user.name} → ${p.label} $${(p.amountCents / 100).toFixed(2)}`);
    await audit(req.user.id, 'BILLING_CHECKOUT_MOCK', `Payment:${payment.id}`, req, { plan });
    return res.json({
      mode: 'mock',
      sessionId: `mock_${payment.id}`,
      url: `${config.frontendUrl}/register?email=${encodeURIComponent(req.user.email || '')}`,
      paymentId: payment.id,
    });
  }

  // Live mode — real Stripe Checkout via REST (no SDK needed).
  const origin = req.headers.origin || config.frontendUrl;
  const form = new URLSearchParams({
    mode: 'payment',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][product_data][name]': `MediLink ${p.label}`,
    'line_items[0][price_data][unit_amount]': String(p.amountCents),
    'line_items[0][quantity]': '1',
    success_url: `${origin}/pricing?paid=1&pid=${payment.id}`,
    cancel_url: `${origin}/pricing?cancelled=1`,
    client_reference_id: payment.id,
  });
  const res2 = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.stripe.key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  if (!res2.ok) throw httpError(502, `Stripe error: ${await res2.text()}`);
  const session = await res2.json();
  await prisma.payment.update({ where: { id: payment.id }, data: { stripeRef: session.id } });
  await audit(req.user.id, 'BILLING_CHECKOUT', `Payment:${payment.id}`, req, { plan, sessionId: session.id });
  res.json({ mode: 'live', url: session.url, sessionId: session.id, paymentId: payment.id });
}));

export default r;
