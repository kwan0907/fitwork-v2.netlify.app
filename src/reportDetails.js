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
