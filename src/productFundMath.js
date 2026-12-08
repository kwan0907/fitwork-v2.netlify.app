import { hkDay } from './reportMath.js'

export const FUND_BRANCHES = ['觀塘', '中環', '佐敦']
export const FUND_LABELS = { refill: '產品補貨', snapshot: '格數／杯數快照', usage: '每月用杯', allocation: '套票產品預留', adjustment: '預留資金調整', marketing: '每月宣傳概算' }
export const roundFund = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100
export const optionalNumber = value => value === '' || value === null || value === undefined ? null : Number(value)
export const activeFundEntries = entries => (entries || []).filter(row => !row.voided_at)
export function validFundDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return false
  const date = new Date(`${day}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day
}

export function validateFundEntry(row, today = hkDay(new Date())) {
  if (!FUND_BRANCHES.includes(row.branch)) throw new Error('請選擇分店。')
  if (!validFundDay(row.record_date) || row.record_date > today) throw new Error('請填實際日期，唔可以係未來日期。')
  if (!Object.hasOwn(FUND_LABELS, row.kind)) throw new Error('紀錄種類無效。')
  const n = key => optionalNumber(row[key])
  const nonnegative = key => n(key) === null || (Number.isFinite(n(key)) && n(key) >= 0)
  for (const key of ['cups', 'vp', 'customer_points', 'stock_cups', 'backend_cups']) {
    if (!nonnegative(key)) throw new Error('杯數、格數及 VP 必須係零或正數。')
  }
  if (['refill', 'allocation'].includes(row.kind) && !(n('amount') > 0)) throw new Error('請填大於零嘅金額。')
  if (row.kind === 'refill' && !(n('cups') > 0)) throw new Error('請填今批實際可供杯數。')
  if (row.kind === 'adjustment' && (!Number.isFinite(n('amount')) || !n('amount') || !String(row.note || '').trim())) throw new Error('資金調整需要非零金額及原因。')
  if (row.kind === 'allocation' && !row.linked_transaction_id) throw new Error('套票預留需要對應原交易。')
  if (row.kind === 'snapshot' && ['customer_points', 'stock_cups', 'backend_cups'].every(key => n(key) === null)) throw new Error('請至少填一個格數或杯數。')
  if (row.kind === 'usage') {
    if (n('cups') === null || !/^\d{4}-\d{2}-01$/.test(row.period_month || '') || !validFundDay(row.period_month) || row.period_month.slice(0, 7) >= today.slice(0, 7)) throw new Error('每月用杯請填已完結月份嘅實際總數；本月杯數可先記快照。')
    const end = new Date(`${row.period_month}T00:00:00Z`)
    end.setUTCMonth(end.getUTCMonth() + 1, 0)
    if (row.record_date !== end.toISOString().slice(0, 10)) throw new Error('每月用杯日期需要對應該月最後一日。')
  }
  if (row.kind === 'marketing') {
    if (!validFundDay(row.period_month) || row.period_month.slice(8) !== '01' || row.period_month.slice(0, 7) > today.slice(0, 7) || row.record_date.slice(0, 7) !== row.period_month.slice(0, 7)) throw new Error('請選擇本月或較早月份。')
    if (n('amount') === null || !Number.isFinite(n('amount')) || n('amount') < 0 || n('inquiries') === null || !Number.isInteger(n('inquiries')) || n('inquiries') < 0) throw new Error('請填宣傳費及查詢人數，冇就填 0。')
  }
  return row
}

// These are projections only. Existing ledger rows are never modified or copied
// into the transactions table. Explicit links suppress the synthetic cash row.
export function withProductFundCash(transactions, entries) {
  const result = [...(transactions || [])]
  const ids = new Set(result.map(row => String(row.id)))
  for (const row of activeFundEntries(entries).filter(row => row.kind === 'refill')) {
    if (row.linked_transaction_id && ids.has(String(row.linked_transaction_id))) continue
    result.push({ id: `product-fund:${row.id}`, type: 'expense', category: '產品採購',
      amount: Number(row.amount), cost: 0, profit: 0, branch: row.branch,
      created_at: `${row.record_date}T12:00:00+08:00`, productFundEntryId: row.id,
      note: `套票產品補貨 ${row.cups} 杯${row.vp == null ? '' : ` · ${row.vp} VP`} · 成本已於套票預扣${row.note ? ` · ${row.note}` : ''}` })
  }
  return result
}

export function suggestedSaleCups(transaction) {
  if (transaction.type !== 'income' || !['運動套票', '運動'].includes(transaction.category)) return null
  const text = String(transaction.note || '')
  if (/售出\s+(?:35點套票|運動30點送5點)(?=$|[\s(（【\[])/.test(text)) return 17.5
  if (/售出\s+(?:10點套票|運動10點)(?=$|[\s(（【\[])/.test(text)) return 5
  return null
}

export function unallocatedFundSales(transactions, entries, settings, today = hkDay(new Date())) {
  if (!settings?.start_date) return []
  const linked = new Set(activeFundEntries(entries).filter(row => row.kind === 'allocation').map(row => String(row.linked_transaction_id)))
  return (transactions || []).filter(row => row.branch === settings.branch && row.type === 'income' && ['運動套票', '運動'].includes(row.category) &&
    hkDay(row.created_at) >= settings.start_date && hkDay(row.created_at) <= today && !linked.has(String(row.id)))
    .map(row => ({ ...row, suggestedCups: suggestedSaleCups(row) }))
}

export function summarizeProductFund(settings, entries, today = hkDay(new Date())) {
  const rows = activeFundEntries(entries).filter(row => row.branch === settings?.branch && row.record_date <= today)
  const cost = Number(settings?.estimated_cost_per_cup ?? 27)
  const ratio = Number(settings?.points_per_cup ?? 2)
  const recentRefills = rows.filter(row => row.kind === 'refill').sort((a, b) => b.record_date.localeCompare(a.record_date) || String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 3)
  const recentCups = recentRefills.reduce((sum, row) => sum + Number(row.cups), 0)
  const actualCost = recentCups ? recentRefills.reduce((sum, row) => sum + Number(row.amount), 0) / recentCups : null
  const estimateCost = actualCost ?? cost
  const sinceStart = rows.filter(row => settings?.start_date && row.record_date >= settings.start_date)
  const allocated = sinceStart.filter(row => row.kind === 'allocation').reduce((sum, row) => sum + Number(row.amount), 0)
  const adjustments = sinceStart.filter(row => row.kind === 'adjustment').reduce((sum, row) => sum + Number(row.amount), 0)
  const spent = sinceStart.filter(row => row.kind === 'refill').reduce((sum, row) => sum + Number(row.amount), 0)
  const reserve = optionalNumber(settings?.opening_reserve) === null ? null : roundFund(Number(settings.opening_reserve) + allocated + adjustments - spent)
  const snapshots = rows.filter(row => row.kind === 'snapshot').sort((a, b) => b.record_date.localeCompare(a.record_date) || String(b.created_at || '').localeCompare(String(a.created_at || '')))
  const snapshot = snapshots[0] || null
  // Never combine point and stock observations taken on different dates.
  const requiredCups = snapshot?.customer_points == null ? null : Number(snapshot.customer_points) / ratio
  const remainingCost = requiredCups === null ? null : roundFund(requiredCups * estimateCost)
  const purchaseCups = requiredCups === null || snapshot.stock_cups == null ? null : Math.max(0, requiredCups - Number(snapshot.stock_cups))
  const purchaseCash = purchaseCups === null ? null : roundFund(purchaseCups * estimateCost)
  const batchCost = roundFund(Number(settings?.refill_cups ?? 200) * estimateCost)
  const recentMonths = []
  const monthStart = new Date(`${today.slice(0, 7)}-01T00:00:00Z`)
  for (let i = 1; i <= 3; i++) {
    const d = new Date(monthStart); d.setUTCMonth(d.getUTCMonth() - i)
    recentMonths.push(d.toISOString().slice(0, 7))
  }
  const usage = rows.filter(row => row.kind === 'usage' && recentMonths.includes(row.period_month?.slice(0, 7)))
  const monthlyCups = usage.length ? usage.reduce((sum, row) => sum + Number(row.cups), 0) / usage.length : null
  return { reserve, allocated: roundFund(allocated), adjustments: roundFund(adjustments), spent: roundFund(spent), actualCost: actualCost === null ? null : roundFund(actualCost), estimateCost: roundFund(estimateCost), batchCost,
    snapshot, requiredCups, remainingCost, purchaseCups, purchaseCash, monthlyCups: monthlyCups === null ? null : roundFund(monthlyCups), usageMonths: usage.length,
    shortfall: reserve === null ? null : roundFund(Math.max(0, batchCost - reserve)) }
}

export function fundCsv(entries) {
  const header = ['日期', '分店', '種類', '金額', '杯數', 'VP', '客人未用格數', '鋪頭現貨杯數', '後台可用杯數', '統計月份', '查詢人數', '原交易編號', '狀態', '作廢原因', '備註']
  const escape = value => {
    let text = String(value ?? '')
    if (typeof value === 'string' && /^[\s]*[=+@-]/.test(text)) text = `'${text}`
    return `"${text.replaceAll('"', '""')}"`
  }
  return '\ufeff' + [header, ...(entries || []).map(row => [row.record_date, row.branch, FUND_LABELS[row.kind], optionalNumber(row.amount), optionalNumber(row.cups), optionalNumber(row.vp), optionalNumber(row.customer_points), optionalNumber(row.stock_cups), optionalNumber(row.backend_cups), row.period_month, optionalNumber(row.inquiries), row.linked_transaction_id, row.voided_at ? '已作廢' : '有效', row.void_reason, row.note])].map(row => row.map(escape).join(',')).join('\r\n')
}

export function marketingMonthSummary(transactions, entries, month, branch) {
  const saved = activeFundEntries(entries).find(row => row.kind === 'marketing' && row.branch === branch && row.period_month?.slice(0, 7) === month)
  const ledger = (transactions || []).filter(row => row.type === 'expense' && row.category === '廣告費用' && row.branch === branch && hkDay(row.created_at).slice(0, 7) === month)
  const amount = saved ? Number(saved.amount) : null
  const inquiries = saved ? Number(saved.inquiries) : null
  return { saved, ledgerAmount: roundFund(ledger.reduce((sum, row) => sum + Number(row.amount || 0), 0)), ledgerCount: ledger.length,
    amount, inquiries, costPerInquiry: inquiries > 0 ? roundFund(amount / inquiries) : null }
}
