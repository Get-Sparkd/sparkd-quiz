import { env } from '../config/env.js';
import { seedQuiz } from '../data/seedQuiz.js';
import {
  dbStatus,
  createRecord,
  updateRecord,
  listAllRecords,
  CONFIG_FIELDS as C,
} from '../db/airtable.js';

// The live quiz config lives in Airtable (Sparkd HQ -> "Quiz Config"), one
// row per slug with the full config as JSON. Falls back to the seed so the
// quiz always renders (local dev, Airtable down, or a broken JSON cell).

async function findConfigRecord() {
  const records = await listAllRecords(env.airtableConfigTable);
  return records.find((r) => (r.fields?.[C.slug] || '').trim() === seedQuiz.slug) || null;
}

function parseConfig(record) {
  try {
    const parsed = JSON.parse(record.fields?.[C.json] || '');
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export async function getQuizConfig() {
  if (dbStatus() === 'connected') {
    try {
      const record = await findConfigRecord();
      const config = record && parseConfig(record);
      if (config) return { data: { ...config, slug: seedQuiz.slug }, status: 200 };
    } catch (err) {
      console.error(JSON.stringify({ event: 'config.load_failed', message: err.message }));
    }
  }
  return { data: seedQuiz, status: 200 };
}

// Pure: the new seed, keeping video URLs the coach already filled in.
export function upgradedConfig(live, seed) {
  const videoById = new Map((live.pillars || []).map((p) => [p.id, p.videoUrl || '']));
  return {
    ...seed,
    pillars: seed.pillars.map((p) => ({ ...p, videoUrl: videoById.get(p.id) || p.videoUrl || '' })),
  };
}

// Insert the seed when no config row exists yet. Coach-panel edits are never
// overwritten, EXCEPT when the seed's questions change (seedVersion bump,
// e.g. the Dec 17 cut from 12 to 9): then the seed replaces the live config,
// keeping pillar video URLs.
export async function seedQuizConfig() {
  if (dbStatus() !== 'connected') return;
  try {
    const existing = await findConfigRecord();
    if (existing) {
      const live = parseConfig(existing);
      if (live && (live.seedVersion || 1) < seedQuiz.seedVersion) {
        const next = upgradedConfig(live, seedQuiz);
        await updateRecord(env.airtableConfigTable, existing.id, {
          [C.json]: JSON.stringify(next, null, 2),
        });
        console.log(JSON.stringify({ event: 'config.seed_upgraded', from: live.seedVersion || 1, to: seedQuiz.seedVersion }));
      }
      return;
    }
    await createRecord(env.airtableConfigTable, {
      [C.slug]: seedQuiz.slug,
      [C.json]: JSON.stringify(seedQuiz, null, 2),
    });
    console.log(JSON.stringify({ event: 'config.seeded', slug: seedQuiz.slug }));
  } catch (err) {
    console.error(JSON.stringify({ event: 'config.seed_failed', message: err.message }));
  }
}

export async function updateQuizConfig(next) {
  if (dbStatus() !== 'connected') {
    return { error: '3. Airtable is not connected, config changes cannot be saved', status: 503 };
  }
  // Saved edits are stamped with the current seedVersion so a restart never
  // treats them as an outdated seed and replaces them.
  const config = { ...next, seedVersion: next.seedVersion ?? seedQuiz.seedVersion, slug: seedQuiz.slug };
  const fields = { [C.slug]: seedQuiz.slug, [C.json]: JSON.stringify(config, null, 2) };
  try {
    const existing = await findConfigRecord();
    if (existing) await updateRecord(env.airtableConfigTable, existing.id, fields);
    else await createRecord(env.airtableConfigTable, fields);
    return { data: config, status: 200 };
  } catch (err) {
    return { error: `3. Could not save config to Airtable: ${err.message}`, status: 502 };
  }
}
