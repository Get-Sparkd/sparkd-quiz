import crypto from 'node:crypto';
import { env } from '../config/env.js';

// Google Sheet sync ("STUCK Quiz Leads") — SERVER-SIDE ONLY.
// Auth: a Google service account (JSON key in env, never in code). Diana
// shares the Sheet with the service account's email as Editor.
// Like Brevo, a missing config or a failed call NEVER fails a submission:
// the caller stores sheetSynced:false and moves on.
//
// Sheet layout (row 1 = headers, already in the Sheet; never move columns):
//   Leads  A Submitted at · B First name · C Email · D Phone · E Instagram ·
//          F Source · G Leak · H FOOD score · I EFFORT score ·
//          J STANDARD score · K Age range · L Open to coaching ·
//          M SMS consent · N One thing to change · O..W the 9 answers
//          (f1 f2 f3 e1 e2 e4 s1 s2 s4). X/Y are for the VAs — never written.
//   Funnel A Date · B Source · C Viewed · D Started · E Finished
//          (F/G are formulas in the Sheet — never written).

export const LEAD_ANSWER_IDS = ['f1', 'f2', 'f3', 'e1', 'e2', 'e4', 's1', 's2', 's4'];
const TZ = 'America/Chicago';
const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

// ── pure helpers (tested) ────────────────────────────────────────────────

function chicagoParts(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(date).map((p) => [p.type, p.value]),
  );
  return parts;
}

// "2026-12-17" in Central time
export function chicagoDate(date = new Date()) {
  const p = chicagoParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

// "2026-12-17 19:05" in Central time
export function chicagoDateTime(date = new Date()) {
  const p = chicagoParts(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

// One Leads row, in the Sheet's exact column order (A..W). The Summary tab
// counts these exact strings, so keep them stable.
export function buildLeadRow(lead, submittedAt = new Date()) {
  const scoreOf = (id) => {
    const s = (lead.scores || []).find((x) => x.pillarId === id);
    return s ? s.raw : '';
  };
  const answers = lead.answers || {};
  return [
    chicagoDateTime(submittedAt),
    lead.name || '',
    lead.email || '',
    lead.phone || '',
    lead.instagram || '',
    lead.source || 'direct',
    String(lead.bottleneckPillarId || '').toUpperCase(),
    scoreOf('food'),
    scoreOf('effort'),
    scoreOf('standard'),
    lead.qualifiers?.ageRange || '',
    lead.qualifiers?.coachingInterest || '',
    lead.smsConsent ? 'Yes' : 'No',
    lead.openAnswer || '',
    ...LEAD_ANSWER_IDS.map((id) => (answers[id] === undefined ? '' : answers[id])),
  ];
}

export function parseServiceAccount(raw) {
  if (!raw) return null;
  const tryParse = (text) => {
    try {
      const json = JSON.parse(text);
      return json.client_email && json.private_key ? json : null;
    } catch {
      return null;
    }
  };
  return tryParse(raw) || tryParse(Buffer.from(raw, 'base64').toString('utf8'));
}

export function sheetsConfigured() {
  return Boolean(env.stuckSheetId && parseServiceAccount(env.googleServiceAccountJson));
}

// ── auth (service account JWT -> access token, cached ~55 min) ───────────

let cachedToken = { value: '', expiresAt: 0 };

function base64url(input) {
  return Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function getAccessToken(fetchImpl) {
  if (cachedToken.value && Date.now() < cachedToken.expiresAt) return cachedToken.value;
  const account = parseServiceAccount(env.googleServiceAccountJson);
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(JSON.stringify({
    iss: account.client_email, scope: SCOPE, aud: 'https://oauth2.googleapis.com/token',
    iat: now, exp: now + 3600,
  }));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const signature = signer.sign(account.private_key).toString('base64')
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const res = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signature}`,
    }),
  });
  if (!res.ok) throw new Error(`token HTTP ${res.status}`);
  const body = await res.json();
  cachedToken = { value: body.access_token, expiresAt: Date.now() + 55 * 60 * 1000 };
  return cachedToken.value;
}

async function sheetsRequest(fetchImpl, path, options = {}) {
  const token = await getAccessToken(fetchImpl);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${env.stuckSheetId}/${path}`;
  const res = await fetchImpl(url, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${detail.slice(0, 200)}`);
  }
  return res.json();
}

// ── public API — returns result objects, never throws ────────────────────

export async function appendLeadRow(lead, fetchImpl = fetch) {
  if (!sheetsConfigured()) {
    console.log('[sheets] not configured (GOOGLE_SERVICE_ACCOUNT_JSON / STUCK_SHEET_ID unset) — skipping');
    return { data: { synced: false }, status: 200 };
  }
  try {
    await sheetsRequest(
      fetchImpl,
      `values/${encodeURIComponent('Leads!A:W')}:append?valueInputOption=RAW&insertDataOption=OVERWRITE`,
      { method: 'POST', body: JSON.stringify({ values: [buildLeadRow(lead)] }) },
    );
    return { data: { synced: true }, status: 200 };
  } catch (err) {
    console.error(`[sheets] lead append failed: ${err.message}`);
    return { data: { synced: false }, status: 200 };
  }
}

// Writes today's absolute counts for one source (Mongo is the source of
// truth). Updates the existing Date+Source row, or appends one. Calls are
// chained in-process so two events can't both append the same new row.
let funnelChain = Promise.resolve();

export function writeFunnelRow(counts, fetchImpl = fetch) {
  if (!sheetsConfigured()) return Promise.resolve({ data: { synced: false }, status: 200 });
  const run = funnelChain.then(async () => {
    try {
      const values = [[counts.date, counts.source, counts.viewed || 0, counts.started || 0, counts.finished || 0]];
      const existing = await sheetsRequest(fetchImpl, `values/${encodeURIComponent('Funnel!A2:B')}`);
      const rows = existing.values || [];
      const index = rows.findIndex((r) => r[0] === counts.date && r[1] === counts.source);
      if (index >= 0) {
        const rowNumber = index + 2;
        await sheetsRequest(
          fetchImpl,
          `values/${encodeURIComponent(`Funnel!A${rowNumber}:E${rowNumber}`)}?valueInputOption=RAW`,
          { method: 'PUT', body: JSON.stringify({ values }) },
        );
      } else {
        await sheetsRequest(
          fetchImpl,
          `values/${encodeURIComponent('Funnel!A:E')}:append?valueInputOption=RAW&insertDataOption=OVERWRITE`,
          { method: 'POST', body: JSON.stringify({ values }) },
        );
      }
      return { data: { synced: true }, status: 200 };
    } catch (err) {
      console.error(`[sheets] funnel write failed: ${err.message}`);
      return { data: { synced: false }, status: 200 };
    }
  });
  funnelChain = run.catch(() => {});
  return run;
}
