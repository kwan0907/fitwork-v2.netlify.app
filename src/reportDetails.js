export function reportDetailRows(report, selection) {
  const rows = report?.rows || []
  switch (selection?.scope) {
    case 'income':
    case 'gross': return rows.filter(row => row.kind === 'income')
    case 'operating': return rows.filter(row => row.kind === 'expense' && !row.excluded)
    case 'net': return rows.filter(row => row.kind === 'income' || (row.kind === 'expense' && !row.excluded))
    case 'category': return rows.filter(row => row.kind === selection.kind &&
      (row.category || '未分類') === selection.category)
    case 'transaction': return rows.filter(row => String(row.id) === String(selection.id))
    default: return []
  }
}

export function reportDetailTotal(report, selection) {
  if (!report) return null
  const metric = { income: 'income', gross: 'recordedGross', operating: 'operatingExpense', net: 'net' }[selection?.scope]
  if (metric) return report[metric]
  const amounts = reportDetailRows(report, selection).map(row => row.amount)
  if (amounts.some(amount => amount === null || amount === undefined)) return null
  return Math.round((amounts.reduce((sum, amount) => sum + Number(amount), 0) + Number.EPSILON) * 100) / 100
}

export function recordedCost(row) {
  const value = row?.cost
  if (value === null || value === undefined || String(value).trim() === '') return null
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

export function reportItemSummary(row) {
  let note = String(row?.note || row?.product_name || '').trim()
    .replace(/^\[(?:交易毛利|淨利):\s*\$?\s*-?[\d,.]+\]\s*/, '')
  const name = String(row?.client_name || '').trim()
  if (name && note.startsWith(`【${name}】`)) note = note.slice(name.length + 2).trim()
  if (name && note.startsWith(`${name} (`) && note.endsWith(')')) {
    note = note.slice(name.length + 2, -1).trim()
  }
  return note.replace(/\s*\n\s*/g, ' · ') || row?.category || '未填寫'
}

export function filterReportDetailRows(rows, query = '', sort = 'date_desc') {
  const normalize = value => String(value || '').normalize('NFKC').toLocaleLowerCase().trim()
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  const matches = (rows || []).filter(row => {
    const text = normalize([row.client_name, row.note, row.product_name, row.category,
      row.branch, row.staff, row.handled_by, row.day, row.created_at].join(' '))
    return terms.every(term => text.includes(term))
  })
  const field = sort.startsWith('amount_') ? 'amount' : sort.startsWith('profit_') ? 'profit' : 'created_at'
  const direction = sort.endsWith('_asc') ? 1 : -1
  const value = row => {
    const raw = row[field]
    if (raw === null || raw === undefined || String(raw).trim() === '') return null
    const parsed = field === 'created_at' ? Date.parse(raw) : Number(raw)
    return Number.isFinite(parsed) ? parsed : null
  }
  return [...matches].sort((a, b) => {
    const left = value(a), right = value(b)
    if (left === null) return right === null ? 0 : 1
    if (right === null) return -1
    return (left - right) * direction
  })
}
