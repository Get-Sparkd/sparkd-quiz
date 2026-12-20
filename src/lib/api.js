// Thin API client — how calls are made; screens decide what and why.
const base = import.meta.env.VITE_API_BASE || '';

export async function fetchQuiz() {
  const res = await fetch(`${base}/api/quiz`);
  if (!res.ok) throw new Error(`quiz fetch failed: ${res.status}`);
  const body = await res.json();
  return body.data;
}

export async function submitQuiz(payload) {
  const res = await fetch(`${base}/api/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || `submit failed: ${res.status}`);
  return body.data;
}

// Funnel counts (viewed / started). Fire-and-forget: a failed count must
// never interrupt the quiz. keepalive lets it finish if the page changes.
export function trackEvent(type, source) {
  try {
    fetch(`${base}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, source: source || '' }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore
  }
}

function adminHeaders(token) {
  return { 'x-admin-token': token, 'Content-Type': 'application/json' };
}

// Coach login: exchange the typed password for the internal admin token.
// The password is sent once, over the wire, and never stored by the client.
export async function adminLogin(password) {
  const res = await fetch(`${base}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || `login failed: ${res.status}`);
  return body.data.token;
}

export async function fetchLeads(token) {
  const res = await fetch(`${base}/api/admin/submissions`, { headers: adminHeaders(token) });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || `leads failed: ${res.status}`);
  return body.data;
}

export async function saveQuizConfig(token, config) {
  const res = await fetch(`${base}/api/admin/quiz`, {
    method: 'PUT',
    headers: adminHeaders(token),
    body: JSON.stringify(config),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || `save failed: ${res.status}`);
  return body.data;
}

export function leadsCsvUrl() {
  return `${base}/api/admin/submissions/export.csv`;
}
