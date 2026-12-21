// Read JSON from Web Storage without letting a corrupted value crash startup.
// localStorage can hold truncated/legacy values (interrupted writes, older app
// versions, manual edits); JSON.parse throwing during store creation would
// blank the whole app. Always fall back to a known-good default instead.
export function readStoredJson(storage, key, fallback, validate) {
  try {
    const raw = storage?.getItem(key)
    if (raw == null || raw === '') return fallback
    const parsed = JSON.parse(raw)
    if (validate && !validate(parsed)) return fallback
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

export const isPlainObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
