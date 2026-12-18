import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLeadRow, chicagoDate, chicagoDateTime, parseServiceAccount, LEAD_ANSWER_IDS,
  appendLeadRow,
} from '../src/services/googleSheetsService.js';
import { upgradedConfig } from '../src/services/quizService.js';
import { seedQuiz } from '../src/data/seedQuiz.js';

test('Sheet answer columns match the seed statement ids, in order', () => {
  assert.deepEqual(LEAD_ANSWER_IDS, seedQuiz.statements.map((s) => s.id));
});

test('Central time helpers (CST, UTC-6 in December)', () => {
  const d = new Date('2026-12-18T01:05:00Z'); // 7:05pm Dec 17 in Chicago
  assert.equal(chicagoDate(d), '2026-12-17');
  assert.equal(chicagoDateTime(d), '2026-12-17 19:05');
});

test('lead row: 23 columns (A..W) in the Sheet order with the exact strings Summary counts', () => {
  const row = buildLeadRow({
    name: 'Ana', email: 'ana@example.com', phone: '+15125550123', instagram: 'ana.fit',
    source: 'dm', bottleneckPillarId: 'food', smsConsent: true,
    qualifiers: { ageRange: '30–39', coachingInterest: 'Yes' },
    openAnswer: 'Stop skipping breakfast',
    scores: [
      { pillarId: 'food', raw: 1 }, { pillarId: 'effort', raw: 4 }, { pillarId: 'standard', raw: 3 },
    ],
    answers: { f1: 0, f2: 1, f3: 0, e1: 2, e2: 1, e4: 1, s1: 1, s2: 2, s4: 0 },
  }, new Date('2026-12-18T01:05:00Z'));
  assert.equal(row.length, 23);
  assert.deepEqual(row.slice(0, 14), [
    '2026-12-17 19:05', 'Ana', 'ana@example.com', '+15125550123', 'ana.fit', 'dm', 'FOOD',
    1, 4, 3, '30–39', 'Yes', 'Yes', 'Stop skipping breakfast',
  ]);
  assert.deepEqual(row.slice(14), [0, 1, 0, 2, 1, 1, 1, 2, 0]);
});

test('lead row: ALL result, no consent, missing source -> direct', () => {
  const row = buildLeadRow({ bottleneckPillarId: 'all', smsConsent: false, answers: {} });
  assert.equal(row[5], 'direct');
  assert.equal(row[6], 'ALL');
  assert.equal(row[12], 'No');
});

test('service account parses from raw JSON or base64; junk -> null', () => {
  const json = JSON.stringify({ client_email: 'x@y.iam.gserviceaccount.com', private_key: 'k' });
  assert.equal(parseServiceAccount(json).client_email, 'x@y.iam.gserviceaccount.com');
  assert.equal(parseServiceAccount(Buffer.from(json).toString('base64')).private_key, 'k');
  assert.equal(parseServiceAccount('nope'), null);
  assert.equal(parseServiceAccount(''), null);
});

test('unconfigured Sheet never fails a submission', async () => {
  let called = false;
  const result = await appendLeadRow({ name: 'Ana' }, async () => { called = true; });
  assert.equal(result.data.synced, false);
  assert.equal(called, false);
});

test('seed upgrade: 12-question live config becomes the 9-question seed, video URLs kept', () => {
  const live = {
    slug: 'stuck-audit', seedVersion: undefined,
    pillars: seedQuiz.pillars.map((p) => ({ ...p, videoUrl: p.id === 'effort' ? 'https://loom.com/x' : '' })),
    statements: [{ id: 'f4', pillarId: 'food', text: 'old' }],
  };
  const next = upgradedConfig(live, seedQuiz);
  assert.equal(next.statements.length, 9);
  assert.equal(next.seedVersion, 2);
  assert.equal(next.pillars.find((p) => p.id === 'effort').videoUrl, 'https://loom.com/x');
  assert.equal(next.pillars.find((p) => p.id === 'food').videoUrl, '');
});
