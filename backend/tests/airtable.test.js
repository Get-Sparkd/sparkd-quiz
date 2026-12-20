import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedQuiz } from '../src/data/seedQuiz.js';
import { submissionToFields, recordToSubmission } from '../src/services/submissionService.js';
import { LEAD_FIELDS as F, STATEMENT_FIELDS } from '../src/db/airtable.js';

const payload = {
  quizSlug: 'stuck-audit',
  name: 'Test Person',
  email: 'T@Example.com',
  instagram: 'test',
  phone: '+15125550123',
  smsConsent: true,
  smsConsentAt: new Date('2026-12-17T00:00:00Z'),
  source: 'dm',
  sourceRaw: 'DM',
  brevoSynced: false,
  qualifiers: { ageRange: '30–39', coachingInterest: 'Maybe' },
  openAnswer: 'Stop skipping breakfast',
  openQuestionId: 'fixOneThing',
  answers: Object.fromEntries(seedQuiz.statements.map((s, i) => [s.id, i % 3])),
  scores: [
    { pillarId: 'food', name: 'FOOD', raw: 3, max: 8, percent: 38 },
    { pillarId: 'effort', name: 'EFFORT', raw: 4, max: 8, percent: 50 },
    { pillarId: 'standard', name: 'STANDARD', raw: 5, max: 8, percent: 63 },
  ],
  bottleneckPillarId: 'food',
};

test('airtable: every seed statement has a readable column', () => {
  for (const s of seedQuiz.statements) assert.ok(STATEMENT_FIELDS[s.id], `missing column for ${s.id}`);
});

test('airtable: submission -> fields is readable for Diana', () => {
  const fields = submissionToFields(payload, seedQuiz.scale);
  assert.equal(fields[F.email], 't@example.com');
  assert.equal(fields[F.leak], 'FOOD');
  assert.equal(fields[F.coachingInterest], 'Maybe');
  assert.equal(fields[F.ageRange], '30–39');
  assert.equal(fields[F.foodPct], 38);
  assert.equal(fields[F.vaFollowUp], 'New');
  assert.equal(fields[F.smsConsent], true);
  assert.equal(fields[F.smsConsentAt], '2026-12-17T00:00:00.000Z');
  assert.equal(fields[STATEMENT_FIELDS.f1], 'Not yet');
  assert.equal(fields[STATEMENT_FIELDS.f2], 'Some days');
  assert.equal(fields[STATEMENT_FIELDS.f3], 'Most days');
});

test('airtable: no SMS consent -> no consent time, "No" leads skip the VA queue', () => {
  const fields = submissionToFields(
    { ...payload, smsConsent: false, qualifiers: { ageRange: '50+', coachingInterest: 'No, I just want free tips' } },
    seedQuiz.scale,
  );
  assert.equal(fields[F.smsConsent], false);
  assert.equal(fields[F.smsConsentAt], null);
  assert.equal(fields[F.vaFollowUp], undefined);
});

test('airtable: record -> submission round-trips for the coach panel', () => {
  const fields = submissionToFields(payload, seedQuiz.scale);
  // Airtable returns select fields as plain names when written by name
  const lead = recordToSubmission({ id: 'recABCDEFGHIJKLMN', createdTime: '2026-12-17T00:00:00.000Z', fields });
  assert.equal(lead._id, 'recABCDEFGHIJKLMN');
  assert.equal(lead.bottleneckPillarId, 'food');
  assert.deepEqual(lead.answers, payload.answers);
  assert.deepEqual(lead.scores, payload.scores);
  assert.deepEqual(lead.qualifiers, payload.qualifiers);
  assert.equal(lead.source, 'dm');
  assert.equal(lead.smsConsent, true);
});
