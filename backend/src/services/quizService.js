import { QuizConfig } from '../models/QuizConfig.js';
import { seedQuiz } from '../data/seedQuiz.js';
import { dbStatus } from '../db/connect.js';

// Returns the live config from Mongo when available; falls back to the
// seed so the quiz still renders in local dev without a database.
export async function getQuizConfig() {
  if (dbStatus() === 'connected') {
    const doc = await QuizConfig.findOne({ slug: seedQuiz.slug }).lean();
    if (doc) {
      const { _id, __v, createdAt, updatedAt, ...config } = doc;
      return { data: config, status: 200 };
    }
  }
  return { data: seedQuiz, status: 200 };
}

export async function seedQuizConfig() {
  if (dbStatus() !== 'connected') return;
  // 1. Insert the seed if there is no config yet
  await QuizConfig.updateOne(
    { slug: seedQuiz.slug },
    { $setOnInsert: seedQuiz },
    { upsert: true },
  );
  // 2. Upgrade an older live config when the seed's questions changed
  //    (e.g. the Dec 17 cut from 12 to 9). Pillar video URLs already set
  //    in the coach panel are kept.
  const live = await QuizConfig.findOne({ slug: seedQuiz.slug }).lean();
  if (live && (live.seedVersion || 1) < seedQuiz.seedVersion) {
    const next = upgradedConfig(live, seedQuiz);
    await QuizConfig.replaceOne({ slug: seedQuiz.slug }, next);
    console.log(JSON.stringify({ event: 'quiz.seed_upgraded', from: live.seedVersion || 1, to: seedQuiz.seedVersion }));
  }
}

// Pure: the new seed, keeping video URLs the coach already filled in.
export function upgradedConfig(live, seed) {
  const videoById = new Map((live.pillars || []).map((p) => [p.id, p.videoUrl || '']));
  return {
    ...seed,
    pillars: seed.pillars.map((p) => ({ ...p, videoUrl: videoById.get(p.id) || p.videoUrl || '' })),
  };
}

export async function updateQuizConfig(next) {
  if (dbStatus() !== 'connected') {
    return { error: '3. Database is not connected, config changes cannot be saved', status: 503 };
  }
  const doc = await QuizConfig.findOneAndUpdate(
    { slug: seedQuiz.slug },
    { $set: { ...next, slug: seedQuiz.slug } },
    { upsert: true, new: true },
  ).lean();
  const { _id, __v, createdAt, updatedAt, ...config } = doc;
  return { data: config, status: 200 };
}
