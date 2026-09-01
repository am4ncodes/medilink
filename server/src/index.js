import express from 'express';
import { createServer } from 'http';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { errorHandler, asyncH } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import screeningRoutes from './routes/screenings.js';
import appointmentRoutes from './routes/appointments.js';
import fhirRoutes from './routes/fhir.js';
import billingRoutes from './routes/billing.js';
import dependentRoutes from './routes/dependents.js';
import prescriptionRoutes from './routes/prescriptions.js';
import labRoutes from './routes/labs.js';
import videoCallRoutes from './routes/videoCalls.js';
import { initWebSocketServer, sendToUser } from './services/websocket.js';
import { setWSSender } from './services/integrations.js';

const app = express();
const server = createServer(app);

// ── Security posture ───────────────────────────────────────────────
app.set('trust proxy', 1); // behind Render/Railway/Heroku proxies
app.use(helmet());
app.use(cors({
  origin: config.frontendUrls,
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
})); // strict allowlist — no wildcards with PHI
app.use(express.json({ limit: '1mb' })); // images stay client-side / object-storage; API takes JSON only
app.use(rateLimit({ windowMs: 15 * 60_000, max: 500, standardHeaders: true }));

// ── Routes ─────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({
  ok: true, service: 'medilink-server', env: config.nodeEnv,
  mock: config.mockMode, uptime: process.uptime() | 0,
  residency: process.env.DATA_RESIDENCY || 'uk',
  capabilities: ['offline-sync', 'gdpr-export', 'fhir-r4', 'nhs-number-validation', 'uk-phone', 'websocket'],
}));
app.get('/providers', asyncH(async (_req, res) => {
  const { prisma } = await import('./db.js');
  const providers = await prisma.provider.findMany();
  res.json({ providers });
}));
app.use('/auth', authRoutes);
app.use('/screenings', screeningRoutes);
app.use('/appointments', appointmentRoutes);
app.use('/fhir', fhirRoutes);
app.use('/billing', billingRoutes);
app.use('/dependents', dependentRoutes);
app.use('/prescriptions', prescriptionRoutes);
app.use('/labs', labRoutes);
app.use('/video-calls', videoCallRoutes);
// UK + offline sync endpoints
import syncRoutes from './routes/sync.js';
import gdprRoutes from './routes/gdpr.js';
app.use('/sync', syncRoutes);
app.use('/gdpr', gdprRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
app.use(errorHandler);

// Make WebSocket sender available to routes
app.set('wsSend', sendToUser);

server.listen(config.port, () => {
  const m = config.mockMode;
  console.log(`MediLink server :${config.port} (${config.nodeEnv})`);
  console.log(`  integrations → twilio:${m.twilio ? 'MOCK' : 'LIVE'} sendgrid:${m.sendgrid ? 'MOCK' : 'LIVE'} stripe:${m.stripe ? 'MOCK' : 'LIVE'} firebase:${m.firebase ? 'MOCK' : 'LIVE'}`);
});

// Initialize WebSocket server
initWebSocketServer(server);
setWSSender(sendToUser);
console.log(`  WebSocket server started on ws://localhost:${config.port}/ws`);
