// 「推廣套票」標記：推廣套票不屬於購買次數／續卡（年嘉許俱樂部報表排除）
// movement_package_settings 冇 is_promotion 欄位，唔改 schema：
// 標記存入現有 keywords 陣列（系統標記，介面唔顯示、唔當 Excel 關鍵字）。
// 舊資料未有標記時按 Kwan 2026-12-31 確認清單預設：
// 推廣（全部 $0）：VIP點數30點、介紹朋友贈堂、體驗卡30人次、新增1格、
//   50積分兌換、100積分兌換、20次測量送2格、推薦朋友送運動2格
// 唔係推廣：試堂$98、10點套票$880、35點套票$2640、實習教練A plan$880、B Plan$2640
export const PROMOTION_MARKER = '__is_promotion__'
export const NOT_PROMOTION_MARKER = '__not_promotion__'
// 價格／成本待定標記（POS 新增款）：售價／成本未定時分別標記，介面顯示
// 「價格待定」／「成本待定」；填返 >0 後自動清除。賣出 $0 已定（如自用卡
// 全是成本）唔加價格待定，亦唔當推廣（靠 NOT_PROMOTION_MARKER 明確標記）。
export const PRICE_PENDING_MARKER = '__price_pending__'
export const COST_PENDING_MARKER = '__cost_pending__'
export const DEFAULT_PROMOTION_KEYS = ['exp_30', 'pkg_vip30', 'referral_free', 'pkg_1_free', 'redeem_50', 'redeem_100']
export const DEFAULT_PROMOTION_LABELS = ['VIP點數30點', '介紹朋友贈堂', '體驗卡30人次', '新增1格',
  '50積分兌換', '100積分兌換', '20次測量送2格', '推薦朋友送運動2格']

const rawKeywords = row => Array.isArray(row?.keywords) ? row.keywords.filter(Boolean) : []

export function cleanPackageKeywords(row) {
  return rawKeywords(row).filter(k => k !== PROMOTION_MARKER && k !== NOT_PROMOTION_MARKER && k !== PRICE_PENDING_MARKER && k !== COST_PENDING_MARKER)
}

export function resolveIsPromotion(row) {
  if (!row) return false
  if (typeof row.is_promotion === 'boolean') return row.is_promotion
  const keywords = rawKeywords(row)
  if (keywords.includes(PROMOTION_MARKER)) return true
  if (keywords.includes(NOT_PROMOTION_MARKER)) return false
  if (DEFAULT_PROMOTION_KEYS.includes(row.package_key)) return true
  if (DEFAULT_PROMOTION_LABELS.includes(String(row.label || '').trim())) return true
  // $0 款預設推廣（Kwan 清單：後面顯示 $0 嘅全部屬於推廣套票）；開關可人手改返
  return Number(row.price) === 0 && row.price !== null && row.price !== undefined && row.price !== ''
}

export function resolvePricePending(row) {
  if (!row) return false
  if (Number(row.price) > 0) return false
  if (typeof row.price_pending === 'boolean') return row.price_pending
  return rawKeywords(row).includes(PRICE_PENDING_MARKER)
}

export function resolveCostPending(row) {
  if (!row) return false
  if (Number(row.base_cost) > 0) return false
  if (typeof row.cost_pending === 'boolean') return row.cost_pending
  const keywords = rawKeywords(row)
  // 舊標記 __price_pending__ 代表價格／成本都未定
  return keywords.includes(COST_PENDING_MARKER) || keywords.includes(PRICE_PENDING_MARKER)
}

export function keywordsWithPromotion(row) {
  const markers = [resolveIsPromotion(row) ? PROMOTION_MARKER : NOT_PROMOTION_MARKER]
  if (resolvePricePending(row)) markers.push(PRICE_PENDING_MARKER)
  if (resolveCostPending(row)) markers.push(COST_PENDING_MARKER)
  return [...cleanPackageKeywords(row), ...markers]
}

// 交易冇 package_key 欄位，靠備註「售出 <套票名>」識別款式：
// 用推廣套票嘅名稱／關鍵字（長字優先）對備註做包含比對。
// 識別唔到嘅舊交易當正常購買計（唔估、唔誤刪）。
const DEFAULT_PROMOTION_MATCHERS = ['體驗卡30人次', '體驗卡30', 'VIP點數30點', 'VIP30',
  '介紹朋友贈堂', '新增1格', '50積分兌換', '100積分兌換', '20次測量送2格', '推薦朋友送運動2格',
  '發佈會送2格', '發佈會後開卡送3格', 'BZ Open Day獎賞2格', 'Open Day獎賞2格']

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
