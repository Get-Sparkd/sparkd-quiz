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

test('seed: STUCK Audit — 12 statements, pillars food/effort/standard, 4 each (max 8), 0/1/2 scale', () => {
  assert.equal(seedQuiz.slug, 'stuck-audit');
  assert.equal(seedQuiz.title, 'The STUCK Audit');
  assert.equal(seedQuiz.statements.length, 12);
  assert.deepEqual(seedQuiz.pillars.map((p) => p.id), ['food', 'effort', 'standard']);
  const counts = seedQuiz.pillars.map(
    (p) => seedQuiz.statements.filter((s) => s.pillarId === p.id).length,
  );
  assert.deepEqual(counts, [4, 4, 4]);
  assert.deepEqual(seedQuiz.scale.map((s) => s.value), [0, 1, 2]);
  assert.deepEqual(seedQuiz.statements.map((s) => s.id),
    ['f1', 'f2', 'f3', 'f4', 'e1', 'e2', 'e3', 'e4', 's1', 's2', 's3', 's4']);
});

test('all "Some days" (1) gives 50% everywhere; first pillar (food) wins the tie', () => {
  const result = scoreAnswers(seedQuiz, answersFor(1));
  assert.equal(result.status, 200);
  assert.deepEqual(result.data.scores.map((s) => s.percent), [50, 50, 50]);
  assert.deepEqual(result.data.scores.map((s) => s.max), [8, 8, 8]);
  assert.equal(result.data.bottleneckPillarId, 'food');
});

test('bottleneck is the lowest PERCENTAGE of max', () => {
  // food 6/8 = 75% | effort 2/8 = 25% | standard 4/8 = 50% -> effort
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 6, effort: 2, standard: 4 }));
  assert.deepEqual(result.data.scores.map((s) => s.percent), [75, 25, 50]);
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

// ── V2 §8: the four specified "IT'S ALL OF IT" / tie tests ──────────────────

test('V2-1: all three pillars <= 3/8 -> "all"', () => {
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 3, effort: 2, standard: 3 }));
  assert.equal(result.data.bottleneckPillarId, 'all');
  // Also: everything "Not yet" (0/8 each) -> all
  assert.equal(scoreAnswers(seedQuiz, answersFor(0)).data.bottleneckPillarId, 'all');
});

test('V2-2: one pillar at 4/8, others <= 3/8 -> NOT "all" (lowest pillar wins)', () => {
  // food 3/8, effort 4/8, standard 2/8 -> standard is lowest %, not "all"
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 3, effort: 4, standard: 2 }));
  assert.notEqual(result.data.bottleneckPillarId, 'all');
  assert.equal(result.data.bottleneckPillarId, 'standard');
});

test('V2-3: tie for lowest between effort and standard -> effort', () => {
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 8, effort: 2, standard: 2 }));
  assert.equal(result.data.bottleneckPillarId, 'effort');
});

test('V2-4: tie between food and effort -> food', () => {
  const result = scoreAnswers(seedQuiz, answersByRaw({ food: 2, effort: 2, standard: 8 }));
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
      scores: [{ pillarId: 'food', raw: 5, max: 8, percent: 63 }],
    },
  ]);
  assert.match(csv, /source/);
  assert.match(csv, /dm/);
  assert.match(csv, /\+15125550123/);
  assert.match(csv, /qualifier:ageRange/);
  assert.match(csv, /30–39/);
  assert.match(csv, /Stop skipping breakfast/);
  assert.match(csv, /food:5\/8 \(63%\)/);
});
