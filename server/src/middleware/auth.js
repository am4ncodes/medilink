import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { audit } from '../services/audit.js';

export function signAccess(user) {
  return jwt.sign({ sub: user.id, role: user.role, name: user.name }, config.jwtSecret, { expiresIn: '15m' });
}

/** Express middleware: verifies Bearer JWT and attaches req.user. */
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing bearer token.' });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: payload.sub, role: payload.role, name: payload.name };
    next();
  } catch {
    await audit(null, 'AUTH_TOKEN_INVALID', 'jwt', req);
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

/** Role guard — mirrors the frontend RequireAuth but is the REAL security boundary. */
export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) {
    return res.status(403).json({ error: `Requires role: ${roles.join('|')}` });
  }
  next();
};
