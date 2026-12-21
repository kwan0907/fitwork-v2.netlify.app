// Pure matching logic for GlobalSearch (kept out of the .vue file so it can
// be unit-tested with node --test, like the other pure src modules).
//
// Phone numbers are stored in mixed formats (9123 4567, +85291234567,
// 852-9123-4567...). A plain substring search misses those, so digit-only
// comparison is applied on top of the normal text match: when the query
// contains at least 4 digits, a row also matches if its digits contain the
// query digits (with an optional leading 852 country code stripped).

export const normalizeSearchText = value => String(value ?? '').trim().toLocaleLowerCase('zh-HK')

export function searchDigits(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  return digits.startsWith('852') && digits.length > 8 ? digits.slice(3) : digits
}

export function matchesSearchTerm(term, ...parts) {
  const needle = normalizeSearchText(term)
  if (!needle) return false
  if (parts.some(part => normalizeSearchText(part).includes(needle))) return true
  const rawDigits = needle.replace(/\D/g, '')
  // '+852 9123' is a partial number: stripping the country code must also
  // work when the remaining digits are shorter than a full 8-digit number.
  const variants = [searchDigits(needle)]
  if (rawDigits.startsWith('852') && rawDigits.length > 3) variants.push(rawDigits.slice(3))
  const usable = variants.filter(digits => digits.length >= 4)
  if (!usable.length) return false
  return parts.some(part => usable.some(digits => searchDigits(part).includes(digits)))
}

function searchRows(rows, term, fields, limit) {
  const all = Array.isArray(rows) ? rows : []
  const matched = normalizeSearchText(term)
    ? all.filter(row => matchesSearchTerm(term, ...fields(row)))
    : all.slice(0, 3)
  return {
    rows: matched.slice(0, limit),
    total: matched.length,
    truncated: matched.length > limit
  }
}

export const searchClients = (clients, term, limit = 8) =>
  searchRows(clients, term, c => [c.name, c.phone, c.branch, c.remark], limit)

export const searchTransactions = (transactions, term, limit = 8) =>
  searchRows(transactions, term, t => [t.client_name, t.category, t.note, t.amount, t.staff], limit)

export function searchProducts(products, term, limit = 8) {
  if (!normalizeSearchText(term)) return { rows: [], total: 0, truncated: false }
  return searchRows(products, term, p => [p.name, p.name_en, p.id], limit)
}
