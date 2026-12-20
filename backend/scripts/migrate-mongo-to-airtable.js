// ONE-TIME: copy every quiz lead (and the saved quiz config) from the old
// MongoDB into Airtable. Safe to re-run: leads already in Airtable (same
// email + same submit time) are skipped, and the config is only written
// when Airtable has none yet.
//
// Run from backend/ with both stores configured:
//   MONGODB_URI=... AIRTABLE_TOKEN=... node scripts/migrate-mongo-to-airtable.js
// Add --dry-run to only count what would be copied.

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { airtableConfigured, listAllRecords } from '../src/db/airtable.js';
import { recordToSubmission, submissionToFields } from '../src/services/submissionService.js';
import { createRecord } from '../src/db/airtable.js';
import { getQuizConfig, updateQuizConfig } from '../src/services/quizService.js';
import { seedQuiz } from '../src/data/seedQuiz.js';

const dryRun = process.argv.includes('--dry-run');
const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) throw new Error('Set MONGODB_URI to the old quiz database');
if (!airtableConfigured()) throw new Error('Set AIRTABLE_TOKEN');

await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
const db = mongoose.connection.db;

// 1. Quiz config — only if Airtable still has the seed / nothing saved
const mongoConfig = await db.collection('quizconfigs').findOne({ slug: seedQuiz.slug });
if (mongoConfig) {
  const { _id, __v, createdAt, updatedAt, ...config } = mongoConfig;
  const current = await getQuizConfig();
  const airtableHasCustom = JSON.stringify(current.data) !== JSON.stringify(seedQuiz);
  if (airtableHasCustom) console.log('config: Airtable already has an edited config — left alone');
  else if (dryRun) console.log('config: would copy Mongo config to Airtable');
  else {
    const saved = await updateQuizConfig(config);
    console.log(saved.error ? `config: FAILED ${saved.error}` : 'config: copied');
  }
}

// 2. Leads
const existing = (await listAllRecords(env.airtableLeadsTable)).map(recordToSubmission);
const seen = new Set(existing.map((l) => `${l.email}|${new Date(l.createdAt).toISOString()}`));
const docs = await db.collection('submissions').find({}).sort({ createdAt: 1 }).toArray();
const scale = (await getQuizConfig()).data.scale;

let copied = 0;
let skipped = 0;
for (const doc of docs) {
  const key = `${String(doc.email).toLowerCase()}|${new Date(doc.createdAt).toISOString()}`;
  if (seen.has(key)) { skipped += 1; continue; }
  if (!dryRun) {
    await createRecord(env.airtableLeadsTable, submissionToFields(doc, scale));
    await new Promise((r) => setTimeout(r, 220)); // stay under 5 req/sec
  }
  copied += 1;
}
console.log(`leads: ${docs.length} in Mongo, ${dryRun ? 'would copy' : 'copied'} ${copied}, skipped ${skipped} already in Airtable`);
await mongoose.disconnect();
