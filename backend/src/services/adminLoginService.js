import crypto from 'node:crypto';

// Coach login: Diana/Jake type ONE password (ADMIN_PASSWORD). The server
// checks it timing-safely and hands back the internal ADMIN_TOKEN, which
// the panel then sends as x-admin-token on /api/admin/* calls (requireAdmin
// is unchanged). The password itself is never stored or returned.

// Compare without leaking length or content: hash both sides to a fixed
// size first, then timingSafeEqual.
export function passwordsMatch(input, configured) {
  if (typeof input !== 'string' || typeof configured !== 'string' || !configured) return false;
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

// Simple in-memory per-IP failure limiter: after maxFailures failed logins
// inside the window, that IP is locked out for lockMs. Successful login
// clears the record. `now` is injectable for tests.
export function createLoginLimiter({ maxFailures = 5, lockMs = 5 * 60 * 1000 } = {}) {
  const records = new Map();
  return {
    isLocked(ip, now = Date.now()) {
      const rec = records.get(ip);
      if (!rec || !rec.lockedUntil) return false;
      if (now >= rec.lockedUntil) {
        records.delete(ip);
        return false;
      }
      return true;
    },
    recordFailure(ip, now = Date.now()) {
      const rec = records.get(ip) || { failures: 0, lockedUntil: 0 };
      rec.failures += 1;
      if (rec.failures >= maxFailures) rec.lockedUntil = now + lockMs;
      records.set(ip, rec);
      return rec;
    },
    recordSuccess(ip) {
      records.delete(ip);
    },
  };
}

// One shared limiter for the running server.
export const loginLimiter = createLoginLimiter();

export function attemptAdminLogin({ password, ip, adminPassword, adminToken, limiter = loginLimiter, now = Date.now() }) {
  // 1. Fail closed when the server has no coach password/token configured
  if (!adminPassword || !adminToken) {
    return { error: '1. Coach login is not configured on the server', status: 503 };
  }
  // 2. Locked out after too many failed tries
  if (limiter.isLocked(ip, now)) {
    return { error: '2. Too many failed sign-in tries — wait a few minutes and try again', status: 429 };
  }
  // 3. Timing-safe password check
  if (!passwordsMatch(password, adminPassword)) {
    limiter.recordFailure(ip, now);
    return { error: '3. That password is not right', status: 401 };
  }
  // 4. Success — clear failures and return the internal API token
  limiter.recordSuccess(ip);
  return { data: { token: adminToken }, status: 200 };
}
