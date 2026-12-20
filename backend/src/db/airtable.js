import { env } from '../config/env.js';

// Thin Airtable REST client (no SDK). Server-side only: the token lives in
// AIRTABLE_TOKEN and never reaches the frontend. Fields are read and written
// by FIELD ID, so Diana can rename columns in Airtable without breaking the app.

const API = 'https://api.airtable.com/v0';

// Field IDs in the Sparkd HQ base -> "Quiz Leads" table.
export const LEAD_FIELDS = {
  name: 'fldfVD0y24I2paTKF', // First name (primary)
  email: 'fldbQSUZxKwotvsxT',
  phone: 'fldsY56HsQVli01hw',
  instagram: 'fldI63GmLVLWBtkX7',
  leak: 'fldShr6zUCBXd5rvv',
  coachingInterest: 'fldjeHZTv04t7Wi0Q',
  ageRange: 'fldjpax7V0IwaSutz',
  openAnswer: 'fldRh6zeczcyPlRys',
  source: 'fldMibUTdOL9tH5wr',
  sourceRaw: 'fldqgoBNsFtx7tttB',
  smsConsent: 'fldYzVC7erPd6LrkN',
  smsConsentAt: 'fld2AD6lTcVjp3zUh',
  foodPct: 'fldHZiNkk36LZFflr',
  effortPct: 'fldvsfMUJ19SBxzRt',
  standardPct: 'fldlmp3ETFMRj11rI',
  vaFollowUp: 'fldVkBrDIDrHfrwvT',
  brevoSynced: 'fld9iqJz8GQYEI3LU',
  quizSlug: 'fldl3NrUt0drT51VB',
  openQuestionId: 'fldX8qb1S3zjwYkTE',
  answersRaw: 'fldQyzTaZ8mdbmS7h',
  scoresRaw: 'fldnBDG4h2IlrxoTW',
  qualifiersRaw: 'fld20M79sd4sEJyth',
  submittedAt: 'fld7ByAUzVooS1xdB',
};

// One readable column per statement (answers shown as the scale label).
// Statements added later in the config editor still land in "Answers (raw)".
export const STATEMENT_FIELDS = {
  f1: 'fldxBtAGKofDmxkqW',
  f2: 'fld5DOnDnRuDgcn5A',
  f3: 'fld0gTqvQpLVwSQ4K',
  f4: 'fldyD3we5SxaqklkH',
  e1: 'fldWo43YOkhvjpsGK',
  e2: 'fld5Ux4nfNum6FpEM',
  e3: 'fldAYcAioFMYKxVwb',
  e4: 'fld1PljVAi5rtXUkT',
  s1: 'fldgriodstT0ojtbi',
  s2: 'fldyJc60vo5ozuJth',
  s3: 'fld1KB1Z5kdS5t9cP',
  s4: 'flduGElpT9DsCinaW',
};

// Field IDs in "Quiz Funnel" (one row per Central-time day per source).
export const FUNNEL_FIELDS = {
  key: 'fldTKr31B5ltF51St', // Key = "YYYY-MM-DD|source" (primary)
  date: 'fldLAsEAnDqj6tclx',
  source: 'fldkJVHDSgTDsmALr',
  viewed: 'fldPHQndKBivQ2vuP',
  started: 'fldRZHxbknPM11pzk',
  finished: 'fldplh9rcB7bvVZGx',
};

// Field IDs in "Quiz Config".
export const CONFIG_FIELDS = {
  slug: 'fldnvjwSgNq561y9X',
  json: 'fldpTuHmW5Ao2SUMy',
};

export function airtableConfigured() {
  return Boolean(env.airtableToken && env.airtableBaseId);
}

// Same contract the Mongo version had: 'connected' means storage works.
export function dbStatus() {
  return airtableConfigured() ? 'connected' : 'disconnected';
}

export function logStorageStatus() {
  if (!airtableConfigured()) {
    console.log(JSON.stringify({ event: 'db.skipped', reason: 'AIRTABLE_TOKEN not set' }));
  } else {
    console.log(JSON.stringify({ event: 'db.airtable', base: env.airtableBaseId }));
  }
}

async function request(method, path, { body, query, fetchImpl = fetch } = {}) {
  const url = new URL(`${API}/${env.airtableBaseId}/${path}`);
  for (const [key, value] of Object.entries(query || {})) {
    if (Array.isArray(value)) value.forEach((v) => url.searchParams.append(key, v));
    else if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  const res = await fetchImpl(url, {
    method,
    headers: {
      Authorization: `Bearer ${env.airtableToken}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const message = json?.error?.message || json?.error?.type || json?.error || `HTTP ${res.status}`;
    const err = new Error(`Airtable ${method} ${path} failed: ${message}`);
    err.status = res.status;
    throw err;
  }
  return json;
}

export async function createRecord(tableId, fields, opts) {
  return request('POST', tableId, {
    ...opts,
    query: { returnFieldsByFieldId: true },
    body: { fields, typecast: true },
  });
}

export async function updateRecord(tableId, recordId, fields, opts) {
  return request('PATCH', `${tableId}/${recordId}`, {
    ...opts,
    query: { returnFieldsByFieldId: true },
    body: { fields, typecast: true },
  });
}

export async function getRecord(tableId, recordId, opts) {
  return request('GET', `${tableId}/${recordId}`, {
    ...opts,
    query: { returnFieldsByFieldId: true },
  });
}

// Pages through every record (Airtable returns max 100 per page).
export async function listAllRecords(tableId, { filterByFormula, sortField, sortDirection = 'desc', fetchImpl } = {}) {
  const records = [];
  let offset;
  do {
    const query = { returnFieldsByFieldId: true, pageSize: 100, offset };
    if (filterByFormula) query.filterByFormula = filterByFormula;
    if (sortField) {
      query['sort[0][field]'] = sortField;
      query['sort[0][direction]'] = sortDirection;
    }
    const page = await request('GET', tableId, { query, fetchImpl });
    records.push(...(page.records || []));
    offset = page.offset;
  } while (offset);
  return records;
}
