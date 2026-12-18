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
  await QuizConfig.updateOne(
    { slug: seedQuiz.slug },
    { $setOnInsert: seedQuiz },
    { upsert: true },
  );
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
