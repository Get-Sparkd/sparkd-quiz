import { env } from '../config/env.js';

// Brevo (email list) sync — SERVER-SIDE ONLY. The API key lives in env and
// never reaches the frontend. A missing key/list id or a failed call must
// never fail a submission: the caller stores brevoSynced:false and moves on.

export function buildBrevoPayload(lead) {
  const attributes = {
    FIRSTNAME: lead.name,
    SMS: lead.phone,
    INSTAGRAM: lead.instagram,
    STUCK_LEAK: String(lead.bottleneckPillarId || '').toUpperCase(),
    QUIZ_SOURCE: lead.source,
    AGE_RANGE: lead.qualifiers?.ageRange || '',
    COACHING_INTEREST: lead.qualifiers?.coachingInterest || '',
    SMS_CONSENT: Boolean(lead.smsConsent),
  };
  const payload = {
    email: lead.email,
    attributes,
    updateEnabled: true,
  };
  const listId = Number(env.brevoStuckListId);
  if (Number.isFinite(listId) && listId > 0) payload.listIds = [listId];
  return payload;
}

export function brevoConfigured() {
  return Boolean(env.brevoApiKey && Number(env.brevoStuckListId) > 0);
}

// Returns { data: { synced: boolean }, status } — expected failures are
// result objects, never throws for Brevo/network problems.
export async function syncBrevoContact(lead, fetchImpl = fetch) {
  // 1. Skip gracefully when Brevo is not configured yet
  if (!brevoConfigured()) {
    console.log('[brevo] not configured (BREVO_API_KEY / BREVO_STUCK_LIST_ID unset) — skipping sync');
    return { data: { synced: false }, status: 200 };
  }
  // 2. Create or update the contact on the STUCK Quiz list
  try {
    const res = await fetchImpl('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: {
        'api-key': env.brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(buildBrevoPayload(lead)),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error(`[brevo] sync failed: HTTP ${res.status} ${detail.slice(0, 200)}`);
      return { data: { synced: false }, status: 200 };
    }
    return { data: { synced: true }, status: 200 };
  } catch (err) {
    console.error(`[brevo] sync error: ${err.message}`);
    return { data: { synced: false }, status: 200 };
  }
}
