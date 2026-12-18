import mongoose from 'mongoose';
import { env } from '../config/env.js';

export function dbStatus() {
  return ['disconnected', 'connected', 'connecting', 'disconnecting'][
    mongoose.connection.readyState
  ] || 'disconnected';
}

export async function connectDb() {
  if (!env.mongodbUri) {
    console.log(JSON.stringify({ event: 'db.skipped', reason: 'MONGODB_URI not set' }));
    return false;
  }
  try {
    await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 8000 });
    console.log(JSON.stringify({ event: 'db.connected' }));
    return true;
  } catch (error) {
    console.log(JSON.stringify({ event: 'db.failed', message: error.message }));
    return false;
  }
}
