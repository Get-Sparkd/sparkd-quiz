import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'backend/.env') });

// Centralized config — fail fast on values the app cannot run without in prod.
export const env = {
  port: Number(process.env.PORT || 4000),
  // Airtable (server-side only). Token = personal access token with
  // data.records:read + data.records:write on the Sparkd HQ base.
  // AIRTABLE_API_KEY is accepted as an alternative name for the same token.
  airtableToken: (process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY || '').trim(),
  airtableBaseId: process.env.AIRTABLE_BASE_ID || 'appPqXlxJ0aKC01i4', // Sparkd HQ
  airtableLeadsTable: process.env.AIRTABLE_LEADS_TABLE || 'tblD4hqhw1wY8C9QO', // Quiz Leads
  airtableConfigTable: process.env.AIRTABLE_CONFIG_TABLE || 'tblXOKmoU7Q98ICf1', // Quiz Config
  airtableFunnelTable: process.env.AIRTABLE_FUNNEL_TABLE || 'tblkvUg5OIYz6aeBP', // Quiz Funnel
  adminToken: process.env.ADMIN_TOKEN || '',
  // Coach panel login password (typed by Diana/Jake; checked server-side,
  // exchanged for adminToken — see adminLoginService). Env only, never code.
  adminPassword: process.env.ADMIN_PASSWORD || '',
  // Brevo (server-side only — never exposed to the frontend)
  brevoApiKey: process.env.BREVO_API_KEY || '',
  brevoStuckListId: process.env.BREVO_STUCK_LIST_ID || '',
  coachEmails: (process.env.COACH_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
};
