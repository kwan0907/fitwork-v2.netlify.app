import { hkDay } from './reportMath.js'
import { isPromotionTransaction } from './packagePromotion.js'

export const ANNUAL_CLUB_ITEMS = [
  '本月首次體驗人數',
  '本月首次開卡(購買套票)人數',
  '本月續卡人數',
  '本月新零售客戶人數',
  '本月成為優惠客戶人數',
  '本月成為直銷商人數',
  '本月由優惠客戶轉為直銷商人數',
  '本月由直銷商戶轉為優惠客戶人數',
  '本月新領班(SP)人數'
]

const CATEGORIES = ['試堂', '運動套票', '零售收入']
const num = value => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : 0
}

// 年嘉許俱樂部報表（唯讀計算，唔寫入任何資料）
// - 首次以全部歷史判定：每位客戶每類別第一筆交易所在月份
// - 第 1 項首次體驗 = 首次試堂人數 + 首次開卡人數（同一人兩邊都計，重複正常）
// - 第 3 項續卡 = 非首次運動套票交易，按月計不重複人數
// - 第 5/6/9 項取逐月控制台 herbalife_stats（recruits_pc / recruits_vip / recruits_sup）
// - 推廣套票（設定「推廣套票」開關）交易完全排除：唔計首次開卡／續卡／體驗入面嘅開卡部分
// - 第 7/8 項系統冇身份變更歷史，一律 null（顯示「—（需人手）」），唔作數
export function calculateAnnualClubReport(transactions, statsRows, year, ownerEmail = '', packages = []) {
  const y = Number(year)
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`)
  const blank = () => Array(9).fill(0)
  const byMonth = Object.fromEntries(months.map(m => [m, blank()]))

  const owner = String(ownerEmail || '').trim().toLowerCase()
  const rows = (transactions || []).filter(t =>
    t && t.type === 'income' && t.client_id !== null && t.client_id !== undefined && t.client_id !== '' &&
    CATEGORIES.includes(t.category) &&
    !isPromotionTransaction(t, packages) &&
    (!owner || String(t.owner_email || '').trim().toLowerCase() === owner))

  const firstDay = new Map() // `${client_id}|${category}` -> earliest hk day
  for (const t of rows) {
    const day = hkDay(t.created_at)
    if (!day) continue
    const key = `${t.client_id}|${t.category}`
    if (!firstDay.has(key) || day < firstDay.get(key)) firstDay.set(key, day)
  }

  const firstCount = { '試堂': {}, '運動套票': {}, '零售收入': {} }
  for (const [key, day] of firstDay) {
    const category = key.slice(key.lastIndexOf('|') + 1)
    const month = day.slice(0, 7)
    if (byMonth[month]) firstCount[category][month] = (firstCount[category][month] || 0) + 1
  }

  const renewClients = Object.fromEntries(months.map(m => [m, new Set()]))
  for (const t of rows) {
    if (t.category !== '運動套票') continue
    const day = hkDay(t.created_at)
    if (!day) continue
    const first = firstDay.get(`${t.client_id}|運動套票`)
    const month = day.slice(0, 7)
    if (first && day > first && renewClients[month]) renewClients[month].add(String(t.client_id))
  }

  for (const month of months) {
    const trial = firstCount['試堂'][month] || 0
    const firstCard = firstCount['運動套票'][month] || 0
    byMonth[month][0] = trial + firstCard
    byMonth[month][1] = firstCard
    byMonth[month][2] = renewClients[month].size
    byMonth[month][3] = firstCount['零售收入'][month] || 0
  }

  for (const row of statsRows || []) {
    const month = String(row?.month || '')
    if (!byMonth[month]) continue
    byMonth[month][4] = num(row.recruits_pc)
    byMonth[month][5] = num(row.recruits_vip)
    byMonth[month][8] = num(row.recruits_sup)
  }

  const monthRows = months.map(month => {
    const values = byMonth[month].slice()
    values[6] = null
    values[7] = null
    return { month, values }
  })
  const totals = Array.from({ length: 9 }, (_, i) =>
    i === 6 || i === 7 ? null : monthRows.reduce((sum, r) => sum + r.values[i], 0))

  return { year: y, items: ANNUAL_CLUB_ITEMS, months: monthRows, totals }
}

const cellText = value => value === null || value === undefined ? '—（需人手）' : String(value)

// WhatsApp 文字版：selection = 'all' 全年逐月，或 'YYYY-MM' 單月
export function formatAnnualClubWhatsApp(report, selection = 'all') {
  if (!report) return ''
  const lines = [`（${report.year}年1月-12月）年嘉許俱樂部報表資料`, '']
  if (selection !== 'all') {
    const row = report.months.find(r => r.month === selection)
    const monthNo = Number(String(selection).slice(5, 7))
    lines[0] = `（${report.year}年${monthNo}月）年嘉許俱樂部報表資料`
    report.items.forEach((item, i) => {
      lines.push(`${i + 1}. ${item}：${row ? cellText(row.values[i]) : '—'}${row && row.values[i] !== null ? '人' : ''}`)
    })
    return lines.join('\n')
  }
  report.items.forEach((item, i) => {
    lines.push(`${i + 1}. ${item}`)
    if (report.totals[i] === null) {
      lines.push('（待補）')
    } else {
      lines.push(report.months.map((r, m) => `${m + 1}月${r.values[i]}`).join('、'))
      lines.push(`全年合計：${report.totals[i]}人`)
    }
    lines.push('')
  })
  return lines.join('\n').trimEnd()
}
