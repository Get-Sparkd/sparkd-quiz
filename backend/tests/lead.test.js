import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhoneE164, normalizeInstagram, normalizeSource } from '../src/services/leadService.js';
import { buildBrevoPayload, brevoConfigured, syncBrevoContact } from '../src/services/brevoService.js';

test('phone: US numbers normalize to E.164, junk is rejected', () => {
  assert.equal(normalizePhoneE164('(512) 555-0123'), '+15125550123');
  assert.equal(normalizePhoneE164('5125550123'), '+15125550123');
  assert.equal(normalizePhoneE164('+1 512 555 0123'), '+15125550123');
  assert.equal(normalizePhoneE164('12345'), null);
  assert.equal(normalizePhoneE164(''), null);
});

test('instagram: strips leading @ and lowercases', () => {
  assert.equal(normalizeInstagram('@GetSparkd'), 'getsparkd');
  assert.equal(normalizeInstagram('  SomeUser '), 'someuser');
});

test('source: allow-list, missing -> direct, unknown -> other + raw kept', () => {
  assert.deepEqual(normalizeSource('dm'), { source: 'dm', sourceRaw: 'dm' });
  assert.deepEqual(normalizeSource(' DM '), { source: 'dm', sourceRaw: ' DM ' });
  assert.deepEqual(normalizeSource(''), { source: 'direct', sourceRaw: '' });
  assert.deepEqual(normalizeSource(undefined), { source: 'direct', sourceRaw: '' });
  assert.deepEqual(normalizeSource('tiktok'), { source: 'other', sourceRaw: 'tiktok' });
});

test('brevo payload maps every spec attribute, updateEnabled true', () => {
  const payload = buildBrevoPayload({
    name: 'Test', email: 't@example.com', phone: '+15125550123', instagram: 'test',
    bottleneckPillarId: 'food', source: 'dm', smsConsent: true,
    qualifiers: { ageRange: '30–39', coachingInterest: 'Maybe' },
  });
  assert.equal(payload.email, 't@example.com');
  assert.equal(payload.updateEnabled, true);
  assert.deepEqual(payload.attributes, {
    FIRSTNAME: 'Test',
    SMS: '+15125550123',
    INSTAGRAM: 'test',
    STUCK_LEAK: 'FOOD',
    QUIZ_SOURCE: 'dm',
    AGE_RANGE: '30–39',
    COACHING_INTEREST: 'Maybe',
    SMS_CONSENT: true,
  });
  // No list id configured in the test env -> no listIds key (sync skips gracefully)
  assert.equal(payload.listIds, undefined);
  assert.equal(brevoConfigured(), false);
});

test('brevo sync skips gracefully (synced:false, no throw) when not configured', async () => {
  const result = await syncBrevoContact({
    name: 'Test', email: 't@example.com', phone: '+15125550123', instagram: 'test',
    bottleneckPillarId: 'all', source: 'direct', smsConsent: false, qualifiers: {},
  });
  assert.deepEqual(result.data, { synced: false });
});
