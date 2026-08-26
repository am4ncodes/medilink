import { PrismaClient } from '@prisma/client';

// One client per process. SQLite in dev; DATABASE_URL env drives provider (file: for SQLite, postgresql:// for Postgres).
// UK low-connectivity handling: client supports retry with exponential backoff for transient failures.

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

// Graceful shutdown
process.on('beforeExit', async () => { await prisma.$disconnect(); });

// Resilient DB helper for UK rural / low-connectivity deployments
// Wraps Prisma calls with retry and handles SQLite busy / Postgres connection issues
export async function withRetry(fn, { retries = 3, baseMs = 150 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      const transient = /sqlite.*busy|database.*locked|timeout|ECONNRESET|ETIMEDOUT|connection/i.test(e.message || '');
      if (!transient || attempt === retries) throw e;
      const delay = baseMs * Math.pow(2, attempt) + Math.random() * 100;
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

// Transaction helper that survives transient errors
export async function txRetry(fn, opts) {
  return withRetry(() => prisma.$transaction(fn), opts);
}

// Health probe used by /health and /sync/status
export async function dbHealth() {
  try {
    await prisma.$queryRaw`SELECT 1 as ok`;
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
