// Instagram DM helpers for the "DM me" buttons.

// Adds the message to the DM link. Instagram does not document ?text= for
// ig.me links, so it may be ignored; copyText below is the fallback.
export function dmLink(dmUrl, message) {
  try {
    const url = new URL(dmUrl);
    if (!url.searchParams.has('text')) url.searchParams.set('text', message);
    return url.toString().replace(/\+/g, '%20');
  } catch {
    return dmUrl;
  }
}

// Copies during the tap itself, because the page may leave for Instagram
// right after. The async clipboard API is only the backup for that reason.
export function copyText(text) {
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
  document.body.appendChild(field);
  field.select();
  field.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    // fall through to the clipboard API
  }
  field.remove();
  if (!copied) navigator.clipboard?.writeText(text).catch(() => {});
}
