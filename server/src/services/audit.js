import { prisma } from '../db.js';

// Audit trail helper — fire-and-forget so a logging failure never blocks care delivery,
// but errors are surfaced in dev so we notice.
export async function audit(actorId, action, resource, req, meta) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: actorId ?? null,
        action,
        resource,
        ip: req?.ip ?? null,
        userAgent: req?.headers?.['user-agent']?.slice(0, 250) ?? null,
        meta: meta ? JSON.stringify(meta).slice(0, 2000) : null,
      },
    });
  } catch (e) {
    console.error('[audit] failed:', e.message);
  }
}

// Never log full identifiers — mask phone/email anywhere they'd hit logs.
export const maskPhone = (p) => (p ? p.slice(0, -4).replace(/\d/g, '•') + p.slice(-4) : '');
export const maskEmail = (e) => (e ? e.replace(/(.{2}).+(@.+)/, '$1***$2') : '');
