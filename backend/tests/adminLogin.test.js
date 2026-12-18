import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

// Test-only credentials, set BEFORE importing the app so env.js picks them
// up. These are throwaway values for the test process only.
process.env.ADMIN_PASSWORD = 'test-only-coach-password';
process.env.ADMIN_TOKEN = 'test-only-admin-token';

const { createApp } = await import('../src/app.js');
const { attemptAdminLogin, createLoginLimiter, passwordsMatch } = await import(
  '../src/services/adminLoginService.js'
);

let server;
let baseUrl;

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

async function postLogin(password) {
  const res = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  return { status: res.status, body: await res.json() };
}

test('login: correct password returns the admin token', async () => {
  const { status, body } = await postLogin('test-only-coach-password');
  assert.equal(status, 200);
  assert.equal(body.data.token, 'test-only-admin-token');
});

test('login: wrong password is 401 and returns no token', async () => {
  const { status, body } = await postLogin('not-the-password');
  assert.equal(status, 401);
  assert.equal(body.data, undefined);
});

test('login: fails closed when ADMIN_PASSWORD is not configured', () => {
  const result = attemptAdminLogin({
    password: 'anything',
    ip: 'test-unconfigured',
    adminPassword: '',
    adminToken: 'test-only-admin-token',
    limiter: createLoginLimiter(),
  });
  assert.equal(result.status, 503);
  assert.match(result.error, /not configured/);
  assert.equal(result.data, undefined);
});

test('login: limiter locks after 5 failures, success clears failures', () => {
  const limiter = createLoginLimiter({ maxFailures: 5, lockMs: 60_000 });
  const cfg = { ip: 'test-limiter', adminPassword: 'pw', adminToken: 'tok', limiter };
  for (let i = 0; i < 5; i += 1) {
    assert.equal(attemptAdminLogin({ ...cfg, password: 'wrong' }).status, 401);
  }
  // Locked: even the right password is refused until the lock expires
  assert.equal(attemptAdminLogin({ ...cfg, password: 'pw' }).status, 429);
  assert.equal(attemptAdminLogin({ ...cfg, password: 'pw', now: Date.now() + 61_000 }).status, 200);
});

test('passwordsMatch: exact match only', () => {
  assert.equal(passwordsMatch('abc', 'abc'), true);
  assert.equal(passwordsMatch('abc', 'abd'), false);
  assert.equal(passwordsMatch('abc', 'abcd'), false);
  assert.equal(passwordsMatch('abc', ''), false);
  assert.equal(passwordsMatch(undefined, 'abc'), false);
});

test('admin APIs still 401 without a token', async () => {
  const res = await fetch(`${baseUrl}/api/admin/submissions`);
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.data, undefined);
});

test('admin APIs pass auth with the login-issued token (then fail on DB, not auth)', async () => {
  const { body } = await postLogin('test-only-coach-password');
  const res = await fetch(`${baseUrl}/api/admin/submissions`, {
    headers: { 'x-admin-token': body.data.token },
  });
  // No Mongo in the test env: requireAdmin lets it through and the service
  // reports 503 database-not-connected — anything except 401 proves auth.
  assert.notEqual(res.status, 401);
});
