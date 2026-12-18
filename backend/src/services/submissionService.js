import { Submission } from '../models/Submission.js';
import { dbStatus } from '../db/connect.js';

export async function saveSubmission(payload) {
  if (dbStatus() !== 'connected') {
    // Scored but not stored — surfaced honestly to the caller.
    return { data: { stored: false }, status: 200 };
  }
  const doc = await Submission.create(payload);
  return { data: { stored: true, id: String(doc._id) }, status: 201 };
}

export async function listSubmissions() {
  if (dbStatus() !== 'connected') {
    return { error: '3. Database is not connected', status: 503 };
  }
  const docs = await Submission.find({}).sort({ createdAt: -1 }).lean();
  return { data: docs, status: 200 };
}

export async function getSubmission(id) {
  if (dbStatus() !== 'connected') {
    return { error: '3. Database is not connected', status: 503 };
  }
  const doc = await Submission.findById(id).lean();
  if (!doc) return { error: '1. No submission found for that id', status: 404 };
  return { data: doc, status: 200 };
}

function plainMap(value) {
  if (!value) return {};
  if (value instanceof Map) return Object.fromEntries(value);
  return value;
}

export function submissionsToCsv(docs) {
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const qualifierIds = [...new Set(docs.flatMap((d) => Object.keys(plainMap(d.qualifiers))))];
  const header = [
    'createdAt', 'name', 'email', 'instagram', 'phone',
    'smsConsent', 'smsConsentAt', 'source', 'sourceRaw', 'brevoSynced', 'sheetSynced',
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
      d.sheetSynced ? 'true' : 'false',
      ...qualifierIds.map((id) => qualifiers[id] || ''),
      d.openAnswer || '', d.bottleneckPillarId,
      (d.scores || []).map((s) => `${s.pillarId}:${s.raw}/${s.max} (${s.percent}%)`).join(' '),
    ].map(esc).join(',');
  });
  return [header.join(','), ...rows].join('\n');
}
