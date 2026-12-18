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
  // Coach panel login password (typed by Diana/Jake; checked server-side,
  // exchanged for adminToken — see adminLoginService). Env only, never code.
  adminPassword: process.env.ADMIN_PASSWORD || '',
  // Brevo (server-side only — never exposed to the frontend)
  brevoApiKey: process.env.BREVO_API_KEY || '',
  brevoStuckListId: process.env.BREVO_STUCK_LIST_ID || '',
  // Google Sheet "STUCK Quiz Leads" (server-side only). The service account
  // JSON key (raw JSON or base64 of it) and the Sheet id live in env only.
  googleServiceAccountJson: process.env.GOOGLE_SERVICE_ACCOUNT_JSON || '',
  stuckSheetId: process.env.STUCK_SHEET_ID || '',
  coachEmails: (process.env.COACH_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
};
