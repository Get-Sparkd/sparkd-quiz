import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'backend/.env') });

// Centralized config — fail fast on values the app cannot run without in prod.
export const env = {
  port: Number(process.env.PORT || 4000),
  mongodbUri: process.env.MONGODB_URI || '',
  adminToken: process.env.ADMIN_TOKEN || '',
  // Brevo (server-side only — never exposed to the frontend)
  brevoApiKey: process.env.BREVO_API_KEY || '',
  brevoStuckListId: process.env.BREVO_STUCK_LIST_ID || '',
  coachEmails: (process.env.COACH_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
};
