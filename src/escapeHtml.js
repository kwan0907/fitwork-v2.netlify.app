// Escape user-supplied text before interpolating it into innerHTML.
// DOM installers build markup as strings; any client name / phone / pasted
// text must go through this first (see clientSmartPasteV2).
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export function escapeHtml(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, ch => ESCAPES[ch])
}
