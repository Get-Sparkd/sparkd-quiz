import express from 'express';
import cors from 'cors';
import { quizRoutes } from './routes/quizRoutes.js';
import { dbStatus } from './db/airtable.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '256kb' }));

  app.get('/health', (req, res) => {
    const db = dbStatus();
    return res.json({ status: 'ok', service: 'sparkd-quiz-backend', db, storage: 'airtable' });
  });

  app.use('/api', quizRoutes());

  app.use((req, res) => res.status(404).json({ error: '1. Not found', status: 404 }));
  return app;
}
