// 「推廣套票」標記：推廣套票不屬於購買次數／續卡（年嘉許俱樂部報表排除）
// movement_package_settings 冇 is_promotion 欄位，唔改 schema：
// 標記存入現有 keywords 陣列（系統標記，介面唔顯示、唔當 Excel 關鍵字）。
// 舊資料未有標記時，免費推廣款預設係推廣：體驗卡30人次、VIP點數30點。
export const PROMOTION_MARKER = '__is_promotion__'
export const NOT_PROMOTION_MARKER = '__not_promotion__'
export const DEFAULT_PROMOTION_KEYS = ['exp_30', 'pkg_vip30']

const rawKeywords = row => Array.isArray(row?.keywords) ? row.keywords.filter(Boolean) : []

export function cleanPackageKeywords(row) {
  return rawKeywords(row).filter(k => k !== PROMOTION_MARKER && k !== NOT_PROMOTION_MARKER)
}

export function resolveIsPromotion(row) {
  if (!row) return false
  if (typeof row.is_promotion === 'boolean') return row.is_promotion
  const keywords = rawKeywords(row)
  if (keywords.includes(PROMOTION_MARKER)) return true
  if (keywords.includes(NOT_PROMOTION_MARKER)) return false
  return DEFAULT_PROMOTION_KEYS.includes(row.package_key)
}

export function keywordsWithPromotion(row) {
  return [...cleanPackageKeywords(row), resolveIsPromotion(row) ? PROMOTION_MARKER : NOT_PROMOTION_MARKER]
}

// 交易冇 package_key 欄位，靠備註「售出 <套票名>」識別款式：
// 用推廣套票嘅名稱／關鍵字（長字優先）對備註做包含比對。
// 識別唔到嘅舊交易當正常購買計（唔估、唔誤刪）。
const DEFAULT_PROMOTION_MATCHERS = ['體驗卡30人次', '體驗卡30', 'VIP點數30點', 'VIP30']

export function promotionMatchers(packages) {
  const matchers = []
  for (const pkg of packages || []) {
    if (!resolveIsPromotion(pkg)) continue
    if (pkg.label) matchers.push(String(pkg.label))
    matchers.push(...cleanPackageKeywords(pkg).map(String))
  }
  const list = (packages && packages.length) ? matchers : DEFAULT_PROMOTION_MATCHERS
  return [...new Set(list.filter(Boolean))].sort((a, b) => b.length - a.length)
}

export function isPromotionTransaction(transaction, packages) {
  if (!transaction || transaction.category !== '運動套票') return false
  const note = String(transaction.note || '')
  if (!note) return false
  return promotionMatchers(packages).some(matcher => note.includes(matcher))
}
