const normalize = value => String(value || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, '')

export function purchaseSourceNumber(value) {
  let text = String(value ?? '').normalize('NFKC').trim().replace(/[−–]/g, '-')
  if (!text) return null
  text = text.replace(/^([+-]?)\s*(?:HK\$|HKD|NT\$|TWD|\$)\s*/i, '$1')
  const negative = /^\(.*\)$/.test(text)
  if (negative) text = text.slice(1, -1)
  text = text.replace(/^([+-]?)\s*(?:HK\$|HKD|NT\$|TWD|\$)\s*/i, '$1').replace(/[,\s]/g, '')
  if (!/^[+-]?\d+(?:\.\d{1,2})?$/.test(text)) return null
  const number = negative ? -Math.abs(Number(text)) : Number(text)
  return Number.isFinite(number) ? number : null
}

export function isPurchaseSourceRefund(row) {
  return Number(row.sourceAmount) < 0 || Number(row.sourceQuantity) < 0 || /退|refund/i.test(String(row.sourceAccount || ''))
}

export const purchaseRefundBlocked = row => isPurchaseSourceRefund(row) ||
  Boolean(row.refundStatus && row.refundStatus !== 'none')

function identity(row) {
  let phone = String(row.phone || '').normalize('NFKC').replace(/\D/g, '')
  if (phone.length === 11 && phone.startsWith('852')) phone = phone.slice(3)
  if (phone.length >= 8 && phone.length <= 15) return { key: `phone:${phone}`, strong: true }
  if (row.matchedClient?.id) return { key: `id:${row.matchedClient.id}`, strong: true }
  return { key: `name:${normalize(row.name)}`, strong: false }
}

function sourceKey(row) {
  const item = normalize(row.sourceItemCode) || normalize(row.rawItem)
  return JSON.stringify([identity(row).key, normalize(row.rawBranch || row.branch), item])
}

function sourceOrder(row) {
  const raw = String(row.sourceDateTime || '')
  const time = raw.match(/(?:(上午|下午|AM|PM)\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?/i)
  let hour = time ? Number(time[2]) : 0
  if (time?.[1] && /下午|PM/i.test(time[1]) && hour < 12) hour += 12
  if (time?.[1] && /上午|AM/i.test(time[1]) && hour === 12) hour = 0
  return `${row.date || ''}T${String(hour).padStart(2, '0')}:${time?.[3] || '00'}:${time?.[4] || '00'}`
}

// Reconcile source sales only. Source amounts never replace configured BZ prices.
// Every source row is retained for review, and both halves of a confirmed pair
// are blocked before customer creation, ledger inserts and package increments.
export function classifyPurchaseRefunds(sourceRows) {
  const rows = sourceRows.map(row => ({ ...row, refundStatus: 'none', refundPartnerRowNumber: null }))
  const sales = new Map()
  const unmatched = []
  const ordered = [...rows].sort((a, b) => sourceOrder(a).localeCompare(sourceOrder(b)) || a.rowNumber - b.rowNumber)
  for (const row of ordered) {
    const key = sourceKey(row)
    if (!isPurchaseSourceRefund(row)) {
      if (row.sourceAmount > 0) {
        if (!sales.has(key)) sales.set(key, [])
        sales.get(key).push(row)
      }
      continue
    }
    const candidates = sales.get(key) || []
    const index = identity(row).strong && (row.sourceItemCode || row.rawItem) && row.sourceAmount !== null && row.sourceAmount !== undefined
      ? candidates.findLastIndex(sale => sale.refundStatus === 'none' &&
        Math.round(sale.sourceAmount * 100) === Math.round(Math.abs(row.sourceAmount) * 100) &&
        (sale.sourceQuantity == null || row.sourceQuantity == null || Math.abs(sale.sourceQuantity) === Math.abs(row.sourceQuantity)))
      : -1
    if (index >= 0) {
      const sale = candidates[index]
      sale.refundStatus = row.refundStatus = 'cancelled'
      sale.refundPartnerRowNumber = row.rowNumber
      row.refundPartnerRowNumber = sale.rowNumber
    } else {
      row.refundStatus = 'unmatched-refund'
      unmatched.push(row)
    }
  }
  for (const refund of unmatched) {
    // Partial, ambiguous or unmatched refunds require review of related sales
    // rather than importing a full package for a partly reversed purchase.
    for (const sale of rows) {
      if (!isPurchaseSourceRefund(sale) && sale.refundStatus === 'none' && sourceKey(sale) === sourceKey(refund)) {
        sale.refundStatus = 'refund-review'
      }
    }
  }
  return rows
}
