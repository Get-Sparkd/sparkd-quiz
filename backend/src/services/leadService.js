// Pure lead-field normalization — no I/O. Used by the controller at the
// boundary and covered by tests.

// US phone -> E.164 (+1XXXXXXXXXX). Returns null when it cannot be a US number.
export function normalizePhoneE164(input) {
  const digits = String(input || '').replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

// Instagram handle: strip one leading @, lowercase, trim.
export function normalizeInstagram(input) {
  return String(input || '').trim().replace(/^@/, '').toLowerCase();
}

export const ALLOWED_SOURCES = ['bio', 'dm', 'story', 'ad', 'email', 'sms', 'podcast', 'app'];

// ?source= tracking: lowercase + trim; missing -> "direct"; anything not on
// the allow-list -> "other", with the raw value preserved in sourceRaw.
export function normalizeSource(rawInput) {
  const raw = rawInput === undefined || rawInput === null ? '' : String(rawInput);
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return { source: 'direct', sourceRaw: raw };
  if (ALLOWED_SOURCES.includes(cleaned)) return { source: cleaned, sourceRaw: raw };
  return { source: 'other', sourceRaw: raw };
}
