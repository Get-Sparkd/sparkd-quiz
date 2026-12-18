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
function pillarAnswers(pillarId, values) {
  const own = seedQuiz.statements.filter((s) => s.pillarId === pillarId);
  const out = {};
  own.forEach((s, i) => { out[s.id] = values[i]; });
  return out;
}

test('seed: 12 statements, 3 pillars, UNEVEN counts 6/2/4, 0/1/2 scale', () => {
  assert.equal(seedQuiz.statements.length, 12);
  assert.equal(seedQuiz.pillars.length, 3);
  const counts = seedQuiz.pillars.map(
    (p) => seedQuiz.statements.filter((s) => s.pillarId === p.id).length,
  );
  assert.deepEqual(counts, [6, 2, 4]);
  assert.deepEqual(seedQuiz.scale.map((s) => s.value), [0, 1, 2]);
});

test('all "Sometimes" (1) gives 50% everywhere; first pillar wins the tie', () => {
  const result = scoreAnswers(seedQuiz, answersFor(1));
  assert.equal(result.status, 200);
  assert.deepEqual(result.data.scores.map((s) => s.percent), [50, 50, 50]);
  assert.deepEqual(result.data.scores.map((s) => s.max), [12, 4, 8]);
  assert.equal(result.data.bottleneckPillarId, seedQuiz.pillars[0].id);
});

test('bottleneck is lowest PERCENTAGE, not lowest raw sum', () => {
  // fuel: raw 5/12 = 42% | move: raw 2/4 = 50% | recover: raw 4/8 = 50%
  // Raw-lowest is move (2), but %-lowest is fuel (42%) -> fuel must win.
  const answers = {
    ...pillarAnswers('fuel', [1, 1, 1, 1, 1, 0]),
    ...pillarAnswers('move', [1, 1]),
    ...pillarAnswers('recover', [1, 1, 1, 1]),
  };
  const result = scoreAnswers(seedQuiz, answers);
  const byRaw = [...result.data.scores].sort((a, b) => a.raw - b.raw)[0];
  assert.equal(byRaw.pillarId, 'move');
  assert.equal(result.data.bottleneckPillarId, 'fuel');
  assert.equal(result.data.scores.find((s) => s.pillarId === 'fuel').percent, 42);
});

test('all "Nailed it" (2) is 100% everywhere; all 0 is 0%', () => {
  assert.deepEqual(scoreAnswers(seedQuiz, answersFor(2)).data.scores.map((s) => s.percent), [100, 100, 100]);
  assert.deepEqual(scoreAnswers(seedQuiz, answersFor(0)).data.scores.map((s) => s.percent), [0, 0, 0]);
});

test('missing or out-of-scale answer is a numbered 422', () => {
  const answers = answersFor(1);
  delete answers.s7;
  assert.equal(scoreAnswers(seedQuiz, answers).status, 422);
  assert.equal(scoreAnswers(seedQuiz, answersFor(1, { s1: 5 })).status, 422);
});

test('CSV export carries qualifiers and the open-ended answer', () => {
  const csv = submissionsToCsv([
    {
      createdAt: new Date('2026-12-17T00:00:00Z'), name: 'Test Person', email: 't@example.com',
      instagram: '@test', phone: '', qualifiers: { fitnessLevel: 'Just getting started', primaryGoal: 'Lose fat' },
      openAnswer: 'Stop skipping breakfast', bottleneckPillarId: 'fuel',
      scores: [{ pillarId: 'fuel', raw: 5, max: 12, percent: 42 }],
    },
  ]);
  assert.match(csv, /qualifier:fitnessLevel/);
  assert.match(csv, /Just getting started/);
  assert.match(csv, /Stop skipping breakfast/);
  assert.match(csv, /fuel:5\/12 \(42%\)/);
});
