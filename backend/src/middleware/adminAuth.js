import { env } from '../config/env.js';

// Coach panel auth (Sazon pattern): the panel sends x-admin-token matching
// ADMIN_TOKEN, OR x-coach-email matching one of COACH_EMAILS when no token
// is configured. Fail closed when neither is configured.
export function requireAdmin(req, res, next) {
  const token = req.header('x-admin-token');
  const coachEmail = (req.header('x-coach-email') || '').toLowerCase();
  if (env.adminToken && token && token === env.adminToken) return next();
  if (!env.adminToken && coachEmail && env.coachEmails.includes(coachEmail)) return next();
  return res.status(401).json({ error: '1. Coach authorization required', status: 401 });
}
