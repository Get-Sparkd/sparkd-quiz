import { env } from '../config/env.js';
import {
  dbStatus,
  createRecord,
  getRecord,
  listAllRecords,
  LEAD_FIELDS as F,
  STATEMENT_FIELDS,
} from '../db/airtable.js';

// Quiz submissions live in Airtable (Sparkd HQ -> "Quiz Leads").
// Each lead gets readable columns for Diana plus raw JSON copies, so the
// coach panel and CSV export get back exactly what was submitted.

const SCALE_LABELS_DEFAULT = { 0: 'Not yet', 1: 'Some days', 2: 'Most days' };

function scaleLabels(scale) {
  if (!Array.isArray(scale) || !scale.length) return SCALE_LABELS_DEFAULT;
  return Object.fromEntries(scale.map((s) => [s.value, s.label]));
}

function plainMap(value) {
  if (!value) return {};
  if (value instanceof Map) return Object.fromEntries(value);
  return value;
}

function toIso(value) {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

// Pure: submission payload -> Airtable fields (by field id).
export function submissionToFields(payload, scale) {
  const answers = plainMap(payload.answers);
  const qualifiers = plainMap(payload.qualifiers);
  const labels = scaleLabels(scale);
  const pct = (id) => (payload.scores || []).find((s) => s.pillarId === id)?.percent;

  const fields = {
    [F.name]: payload.name,
    [F.email]: String(payload.email || '').toLowerCase(),
    [F.phone]: payload.phone || '',
    [F.instagram]: payload.instagram || '',
    [F.leak]: String(payload.bottleneckPillarId || '').toUpperCase(),
    [F.coachingInterest]: qualifiers.coachingInterest || null,
    [F.ageRange]: qualifiers.ageRange || null,
    [F.openAnswer]: payload.openAnswer || '',
    [F.source]: payload.source || 'direct',
    [F.sourceRaw]: payload.sourceRaw || '',
    [F.smsConsent]: Boolean(payload.smsConsent),
    [F.smsConsentAt]: payload.smsConsent ? toIso(payload.smsConsentAt) || null : null,
    [F.foodPct]: pct('food') ?? null,
    [F.effortPct]: pct('effort') ?? null,
    [F.standardPct]: pct('standard') ?? null,
    [F.brevoSynced]: Boolean(payload.brevoSynced),
    [F.quizSlug]: payload.quizSlug || '',
    [F.openQuestionId]: payload.openQuestionId || '',
    [F.answersRaw]: JSON.stringify(answers),
    [F.scoresRaw]: JSON.stringify(payload.scores || []),
    [F.qualifiersRaw]: JSON.stringify(qualifiers),
    [F.submittedAt]: toIso(payload.createdAt) || new Date().toISOString(),
  };
  // New leads start in the VA follow-up queue when open to coaching.
  if (['Yes', 'Maybe'].includes(qualifiers.coachingInterest)) fields[F.vaFollowUp] = 'New';

  for (const [statementId, fieldId] of Object.entries(STATEMENT_FIELDS)) {
    const value = answers[statementId];
    if (value !== undefined && value !== null) fields[fieldId] = labels[value] ?? String(value);
  }
  return fields;
}

function parseJson(text, fallback) {
  try {
    return text ? JSON.parse(text) : fallback;
  } catch {
    return fallback;
  }
}

function selectName(value) {
  if (!value) return '';
  return typeof value === 'object' ? value.name || '' : String(value);
}

// Pure: Airtable record -> the lead shape the coach panel already uses.
export function recordToSubmission(record) {
  const f = record.fields || {};
  const createdAt = f[F.submittedAt] || record.createdTime;
  return {
    _id: record.id,
    quizSlug: f[F.quizSlug] || '',
    name: f[F.name] || '',
    email: f[F.email] || '',
    instagram: f[F.instagram] || '',
    phone: f[F.phone] || '',
    smsConsent: Boolean(f[F.smsConsent]),
    smsConsentAt: f[F.smsConsentAt] || undefined,
    source: selectName(f[F.source]) || 'direct',
    sourceRaw: f[F.sourceRaw] || '',
    brevoSynced: Boolean(f[F.brevoSynced]),
    qualifiers: parseJson(f[F.qualifiersRaw], {}),
    openAnswer: f[F.openAnswer] || '',
    openQuestionId: f[F.openQuestionId] || '',
    answers: parseJson(f[F.answersRaw], {}),
    scores: parseJson(f[F.scoresRaw], []),
    bottleneckPillarId: selectName(f[F.leak]).toLowerCase(),
    vaFollowUp: selectName(f[F.vaFollowUp]),
    createdAt,
    updatedAt: createdAt,
  };
}

export async function saveSubmission(payload, { scale } = {}) {
  if (dbStatus() !== 'connected') {
    // Scored but not stored — surfaced honestly to the caller.
    return { data: { stored: false }, status: 200 };
  }
  try {
    const record = await createRecord(env.airtableLeadsTable, submissionToFields(payload, scale));
    return { data: { stored: true, id: record.id }, status: 201 };
  } catch (err) {
    // Never lose the lead's result screen over a storage hiccup; log loudly.
    console.error(JSON.stringify({ event: 'submission.store_failed', message: err.message }));
    return { data: { stored: false }, status: 200 };
  }
}

export async function listSubmissions() {
  if (dbStatus() !== 'connected') {
    return { error: '3. Airtable is not connected (AIRTABLE_TOKEN not set)', status: 503 };
  }
  try {
    const records = await listAllRecords(env.airtableLeadsTable, { sortField: F.submittedAt });
    return { data: records.map(recordToSubmission), status: 200 };
  } catch (err) {
    return { error: `3. Could not load leads from Airtable: ${err.message}`, status: 502 };
  }
}

export async function getSubmission(id) {
  if (dbStatus() !== 'connected') {
    return { error: '3. Airtable is not connected (AIRTABLE_TOKEN not set)', status: 503 };
  }
  if (!/^rec[A-Za-z0-9]{14}$/.test(String(id))) {
    return { error: '1. No submission found for that id', status: 404 };
  }
  try {
    const record = await getRecord(env.airtableLeadsTable, id);
    return { data: recordToSubmission(record), status: 200 };
  } catch (err) {
    if (err.status === 404) return { error: '1. No submission found for that id', status: 404 };
    return { error: `3. Could not load lead from Airtable: ${err.message}`, status: 502 };
  }
}

export function submissionsToCsv(docs) {
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const qualifierIds = [...new Set(docs.flatMap((d) => Object.keys(plainMap(d.qualifiers))))];
  const header = [
    'createdAt', 'name', 'email', 'instagram', 'phone',
    'smsConsent', 'smsConsentAt', 'source', 'sourceRaw', 'brevoSynced',
    ...qualifierIds.map((id) => `qualifier:${id}`),
    'openAnswer', 'bottleneckPillarId', 'scores',
  ];
  const rows = docs.map((d) => {
    const qualifiers = plainMap(d.qualifiers);
    return [
      d.createdAt, d.name, d.email, d.instagram || '', d.phone || '',
      d.smsConsent ? 'true' : 'false',
      d.smsConsentAt ? new Date(d.smsConsentAt).toISOString() : '',
      d.source || '', d.sourceRaw || '', d.brevoSynced ? 'true' : 'false',
      ...qualifierIds.map((id) => qualifiers[id] || ''),
      d.openAnswer || '', d.bottleneckPillarId,
      (d.scores || []).map((s) => `${s.pillarId}:${s.raw}/${s.max} (${s.percent}%)`).join(' '),
    ].map(esc).join(',');
  });
  return [header.join(','), ...rows].join('\n');
}
