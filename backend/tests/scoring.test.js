import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreAnswers } from '../src/services/scoringService.js';
import { seedQuiz } from '../src/data/seedQuiz.js';
import { submissionsToCsv } from '../src/services/submissionService.js';

function answersFor(value, overrides = {}) {
  const answers = {};
  for (const s of seedQuiz.statements) answers[s.id] = value;
  return { ...answers, ...overrides };
}
// Build answers from per-pillar raw totals (greedy fill 2,2,...)
function answersByRaw(rawByPillar) {
  const answers = {};
  for (const pillar of seedQuiz.pillars) {
    let remaining = rawByPillar[pillar.id] ?? 0;
    for (const s of seedQuiz.statements.filter((x) => x.pillarId === pillar.id)) {
      const v = Math.min(2, remaining);
      answers[s.id] = v;
      remaining -= v;
    }
  }
  return answers;
}

test('seed: STUCK Audit — 9 statements, pillars food/effort/standard, 3 each (max 6), 0/1/2 scale', () => {
  assert.equal(seedQuiz.slug, 'stuck-audit');
  assert.equal(seedQuiz.title, 'The STUCK Audit');
  assert.equal(seedQuiz.seedVersion, 2);
  assert.equal(seedQuiz.statements.length, 9);
  assert.deepEqual(seedQuiz.pillars.map((p) => p.id), ['food', 'effort', 'standard']);
  const counts = seedQuiz.pillars.map(
    (p) => seedQuiz.statements.filter((s) => s.pillarId === p.id).length,
  );
  assert.deepEqual(counts, [3, 3, 3]);
  assert.deepEqual(seedQuiz.scale.map((s) => s.value), [0, 1, 2]);
  assert.deepEqual(seedQuiz.statements.map((s) => s.id),
    ['f1', 'f2', 'f3', 'e1', 'e2', 'e4', 's1', 's2', 's4']);
});

test('frontend fallback config mirrors the backend seed', async () => {
  const { seedQuiz: frontendSeed } = await import('../../src/config/quizConfig.js');
  assert.deepEqual(frontendSeed, seedQuiz);
});

test('all "Some days" (1) gives 50% everywhere; first pillar (food) wins the tie', () => {
  const result = scoreAnswers(seedQuiz, answersFor(1));
  assert.equal(result.status, 200);
  assert.deepEqual(result.data.scores.map((s) => s.percent), [50, 50, 50]);
  assert.deepEqual(result.data.scores.map((s) => s.max), [6, 6, 6]);
  assert.equal(result.data.bottleneckPillarId, 'food');
});

test('bottleneck is the lowest PERCENTAGE of max', () => {
  // food 5/6 = 83% | effort 3/6 = 50% | standard 4/6 = 67% -> effort
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 5, effort: 3, standard: 4 }));
  assert.deepEqual(result.data.scores.map((s) => s.percent), [83, 50, 67]);
  assert.equal(result.data.bottleneckPillarId, 'effort');
});

test('all "Most days" (2) is 100% everywhere', () => {
  const result = scoreAnswers(seedQuiz, answersFor(2));
  assert.deepEqual(result.data.scores.map((s) => s.percent), [100, 100, 100]);
  assert.equal(result.data.bottleneckPillarId, 'food');
});

test('missing or out-of-scale answer is a numbered 422', () => {
  const answers = answersFor(1);
  delete answers.e2;
  assert.equal(scoreAnswers(seedQuiz, answers).status, 422);
  assert.equal(scoreAnswers(seedQuiz, answersFor(1, { f1: 5 })).status, 422);
});

// ── "IT'S ALL OF IT" / tie rules (9-question version: <= 2/6) ─────────────

test('ALL-1: all three pillars <= 2/6 -> "all"', () => {
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 2, effort: 1, standard: 2 }));
  assert.equal(result.data.bottleneckPillarId, 'all');
  // Also: everything "Not yet" (0/6 each) -> all
  assert.equal(scoreAnswers(seedQuiz, answersFor(0)).data.bottleneckPillarId, 'all');
});

test('ALL-2: one pillar at 3/6, others <= 2/6 -> NOT "all" (lowest pillar wins)', () => {
  // food 2/6, effort 3/6, standard 1/6 -> standard is lowest %, not "all"
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 2, effort: 3, standard: 1 }));
  assert.notEqual(result.data.bottleneckPillarId, 'all');
  assert.equal(result.data.bottleneckPillarId, 'standard');
});

test('TIE-1: tie for lowest between effort and standard -> effort', () => {
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 6, effort: 2, standard: 2 }));
  assert.equal(result.data.bottleneckPillarId, 'effort');
});

test('TIE-2: tie between food and effort -> food', () => {
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 2, effort: 2, standard: 6 }));
  assert.equal(result.data.bottleneckPillarId, 'food');
});

test('CSV export carries qualifiers, open answer, source, phone, consent, brevo flag', () => {
  const csv = submissionsToCsv([
    {
      createdAt: new Date('2026-12-17T00:00:00Z'), name: 'Test Person', email: 't@example.com',
      instagram: 'test', phone: '+15125550123', smsConsent: true,
      smsConsentAt: new Date('2026-12-17T00:00:00Z'), source: 'dm', sourceRaw: 'dm',
      brevoSynced: false,
      qualifiers: { ageRange: '30–39', coachingInterest: 'Yes' },
      openAnswer: 'Stop skipping breakfast', bottleneckPillarId: 'food',
      scores: [{ pillarId: 'food', raw: 5, max: 6, percent: 83 }],
    },
  ]);
  assert.match(csv, /source/);
  assert.match(csv, /dm/);
  assert.match(csv, /\+15125550123/);
  assert.match(csv, /qualifier:ageRange/);
  assert.match(csv, /30–39/);
  assert.match(csv, /Stop skipping breakfast/);
  assert.match(csv, /food:5\/6 \(83%\)/);
  assert.match(csv, /sheetSynced/);
});
