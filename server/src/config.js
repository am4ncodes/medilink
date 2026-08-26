// Central config: everything is env-driven, everything has a safe demo default.
// THE golden hackathon rule: `git clone && npm i && npm run dev` must work with ZERO keys.
import 'dotenv/config';

const bool = (v, d = false) => (v === undefined ? d : v === 'true' || v === '1');

export const config = {
  port: Number(process.env.PORT || 3001),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  frontendUrls: (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map(s => s.trim()).filter(Boolean),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-rotate-me', // fail closed in prod
  dbUrl: process.env.DATABASE_URL || 'file:./dev.db',

  // Mock-first integrations: service goes live the moment its keys exist.
  mockMode: {
    twilio: !process.env.TWILIO_ACCOUNT_SID,
    sendgrid: !process.env.SENDGRID_API_KEY,
    stripe: !process.env.STRIPE_SECRET_KEY,
    firebase: !process.env.FIREBASE_API_KEY,
  },

  twilio: {
    sid: process.env.TWILIO_ACCOUNT_SID,
    token: process.env.TWILIO_AUTH_TOKEN,
    from: process.env.TWILIO_FROM_NUMBER,
  },
  sendgrid: { key: process.env.SENDGRID_API_KEY, from: process.env.EMAIL_FROM || 'no-reply@medilink.demo' },
  stripe: { key: process.env.STRIPE_SECRET_KEY },
  firebase: { apiKey: process.env.FIREBASE_API_KEY },
};

if (config.nodeEnv === 'production' && config.jwtSecret.startsWith('dev-only')) {
  throw new Error('Refusing to boot in production with a dev JWT secret.');
}
