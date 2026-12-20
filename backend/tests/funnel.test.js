import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chicagoDate, funnelKey, recordFunnelEvent } from '../src/services/funnelService.js';
import { upgradedConfig } from '../src/services/quizService.js';
import { seedQuiz } from '../src/data/seedQuiz.js';

test('funnel: days are counted in Central time', () => {
  // 03:30 UTC on Dec 20 is still Dec 19 in Austin
  assert.equal(chicagoDate(new Date('2026-12-20T03:30:00Z')), '2026-12-19');
  assert.equal(chicagoDate(new Date('2026-12-20T07:00:00Z')), '2026-12-20');
});

test('funnel: one key per day per source, blank source -> other', () => {
  assert.equal(funnelKey('2026-12-19', 'ad'), '2026-12-19|ad');
  assert.equal(funnelKey('2026-12-19', ''), '2026-12-19|other');
});

test('funnel: unknown event is a numbered 422, and no Airtable token never blocks', async () => {
  assert.equal((await recordFunnelEvent('clicked', 'ad')).status, 422);
  const result = await recordFunnelEvent('viewed', 'ad'); // no AIRTABLE_TOKEN in tests
  assert.equal(result.status, 200);
  assert.equal(result.data.counted, false);
});

test('seed upgrade: the 12-question live config becomes the 9-question seed, video URLs kept', () => {
  const live = {
    seedVersion: 1,
    statements: Array.from({ length: 12 }, (_, i) => ({ id: `x${i}` })),
    pillars: seedQuiz.pillars.map((p) => ({ ...p, videoUrl: p.id === 'food' ? 'https://youtu.be/food' : '' })),
  };
  const next = upgradedConfig(live, seedQuiz);
  assert.equal(next.seedVersion, 2);
  assert.equal(next.statements.length, 9);
  assert.equal(next.pillars.find((p) => p.id === 'food').videoUrl, 'https://youtu.be/food');
});
