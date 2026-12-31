import { supabase } from './supabase'
import { cleanPackageKeywords, keywordsWithPromotion, resolveIsPromotion, resolvePricePending, resolveCostPending } from './packagePromotion.js'

export const DEFAULT_MOVEMENT_PACKAGES = [
  {
    package_key: 'trial', label: '試堂', emoji: '🧪', price: 98, base_cost: 52,
    category: '試堂', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: true, referral_cost: 53, referral_price_override: 0,
    force_income_when_zero: false, keywords: ['試堂'], is_active: true, sort_order: 10
  },
  {
    package_key: 'pkg_10', label: '10點套票', emoji: '🎟️', price: 880, base_cost: 399,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: true, new_customer_discount: 98,
    apply_referral_cost: true, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['運動10點', '10點套票', '10點'], is_active: true, sort_order: 20
  },
  {
    package_key: 'pkg_35', label: '35點套票', emoji: '👑', price: 2640, base_cost: 1316.5,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: true, new_customer_discount: 98,
    apply_referral_cost: true, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['35點套票', '35點', 'VVIP 35點', 'VVIP35點'], is_active: true, sort_order: 30
  },
  {
    package_key: 'pkg_vip30', label: 'VIP點數30點', emoji: '🌟', price: 0, base_cost: 1155, is_promotion: true,
    category: '運動套票', transaction_mode: 'auto', force_profit: 0, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: true, new_customer_discount: 98,
    apply_referral_cost: true, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: true, keywords: ['VIP點數30點', 'VIP30'], is_active: true, sort_order: 40
  },
  {
    package_key: 'referral_free', is_promotion: true, label: '介紹朋友贈堂', emoji: '🤝', price: 0, base_cost: 53,
    category: '贈堂', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false,
    keywords: ['推薦朋友送運動2格', '推介朋友送運動2格', '介紹朋友送運動2格', '介紹朋友贈堂'],
    is_active: true, sort_order: 50
  },
  {
    package_key: 'exp_30', label: '體驗卡30人次', emoji: '🎟️', price: 0, base_cost: 750, is_promotion: true,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: true, new_customer_discount: 98,
    apply_referral_cost: true, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['體驗卡30人次', '體驗卡30'], is_active: true, sort_order: 60
  },
  {
    package_key: 'pkg_1_free', is_promotion: true, label: '新增1格', emoji: '🆓', price: 0, base_cost: 25.5,
    category: '贈堂', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['新增1格', '加1格'], is_active: true, sort_order: 70
  },
  {
    package_key: 'redeem_50', is_promotion: true, label: '50積分兌換', emoji: '🎁', price: 0, base_cost: 399,
    category: '積分兌換', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['50積分兌換', '50積分'], is_active: true, sort_order: 80
  },
  {
    package_key: 'redeem_100', is_promotion: true, label: '100積分兌換', emoji: '🎁', price: 0, base_cost: 1197,
    category: '積分兌換', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['100積分兌換', '100積分'], is_active: true, sort_order: 90
  },
  // POS 有、BZ 未有（Kwan 2026-12-31 確認新增，1點=1格）。
  // 價格／成本按 Kwan 2026-12-31 提供更新：自用卡等全是成本、賣出 $0 已定，
  // 唔顯示價格待定、唔當推廣；包場等成本未定保留 cost_pending 顯示「成本待定」。
  // 促銷卡40點暫時冇繼續，is_active=false 隱藏（下拉唔顯示，設定頁可再啟用）。
  {
    package_key: 'self_10', label: '自用卡10點', emoji: '🎟️', price: 0, base_cost: 65, is_promotion: false, price_pending: false, cost_pending: false,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['自用卡10點', '自用卡10'], is_active: true, sort_order: 100
  },
  {
    package_key: 'self_30cup', label: '自用卡30杯', emoji: '🥤', price: 0, base_cost: 195, is_promotion: false, price_pending: false, cost_pending: false,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['自用卡30杯', '自用卡30'], is_active: true, sort_order: 110
  },
  {
    package_key: 'promo_card_40', label: '促銷卡40點', emoji: '🎟️', price: 0, base_cost: 0, is_promotion: false, price_pending: true, cost_pending: true,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['促銷卡40點', '促銷卡40'], is_active: false, sort_order: 120
  },
  {
    package_key: 'pkg_1', label: '運動格1點', emoji: '🎟️', price: 0, base_cost: 26, is_promotion: false, price_pending: false, cost_pending: false,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['運動格1點', '運動1點', '運動1格'], is_active: true, sort_order: 130
  },
  {
    package_key: 'pkg_30plus5', label: '運動30點送5點', emoji: '👑', price: 0, base_cost: 844, is_promotion: false, price_pending: false, cost_pending: false,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['運動30點送5點', '30點送5點'], is_active: true, sort_order: 140
  },
  {
    package_key: 'venue_booking', label: '包場', emoji: '🏟️', price: 1078, base_cost: 0, is_promotion: false, price_pending: false, cost_pending: true,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['包場'], is_active: true, sort_order: 150
  },
  {
    package_key: 'launch_gift_2', label: '發佈會送2格', emoji: '🎁', price: 0, base_cost: 0, is_promotion: true, price_pending: false, cost_pending: true,
    category: '贈堂', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['發佈會送2格', '發佈會送2點'], is_active: true, sort_order: 160
  },
  {
    package_key: 'launch_open_gift_3', label: '發佈會後開卡送3格', emoji: '🎁', price: 0, base_cost: 0, is_promotion: true, price_pending: false, cost_pending: true,
    category: '贈堂', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['發佈會後開卡送3格', '發佈會後開卡送3點'], is_active: true, sort_order: 170
  },
  {
    package_key: 'promo_card_30plus8', label: '促銷卡30格送8格', emoji: '🎟️', price: 2640, base_cost: 0, is_promotion: false, price_pending: false, cost_pending: true,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['促銷卡30格送8格', '促銷卡30格', '促銷卡30點送8點'], is_active: true, sort_order: 180
  },
  {
    package_key: 'exp_20', label: '體驗卡20點(10人次)', emoji: '🎟️', price: 0, base_cost: 264, is_promotion: false, price_pending: false, cost_pending: false,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 1,
    increment_pkg_count: true, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['體驗卡20點', '體驗卡10人次'], is_active: true, sort_order: 190
  },
  {
    package_key: 'nc_single', label: 'NC卡(單杯)', emoji: '🥤', price: 68, base_cost: 0, is_promotion: false, price_pending: false, cost_pending: true,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['NC卡(單杯)', 'NC卡單杯', 'NC單杯'], is_active: true, sort_order: 200
  },
  {
    package_key: 'nc_10meal', label: 'NC卡(10餐)', emoji: '🥤', price: 598, base_cost: 0, is_promotion: false, price_pending: false, cost_pending: true,
    category: '運動套票', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['NC卡(10餐)', 'NC卡10餐', 'NC10餐'], is_active: true, sort_order: 210
  },
  {
    package_key: 'open_day_gift_2', label: 'BZ Open Day獎賞2格', emoji: '🎁', price: 0, base_cost: 0, is_promotion: true, price_pending: false, cost_pending: true,
    category: '贈堂', transaction_mode: 'auto', force_profit: null, expiry_years: 0,
    increment_pkg_count: false, apply_new_customer_discount: false, new_customer_discount: 98,
    apply_referral_cost: false, referral_cost: 53, referral_price_override: null,
    force_income_when_zero: false, keywords: ['BZ Open Day獎賞2格', 'Open Day獎賞2格', 'Open Day獎賞2點'], is_active: true, sort_order: 220
  }
]

export const POS_PACKAGE_KEYS = ['self_10','self_30cup','promo_card_40','pkg_1','pkg_30plus5','venue_booking','launch_gift_2','launch_open_gift_3','promo_card_30plus8','exp_20','nc_single','nc_10meal','open_day_gift_2']

const toNumber = (value, fallback = 0) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function normalizeMovementPackage(row) {
  return {
    id: row.id || null,
    owner_email: row.owner_email || '',
    package_key: row.package_key || '',
    label: row.label || '未命名套票',
    emoji: row.emoji || '🎟️',
    price: toNumber(row.price),
    base_cost: toNumber(row.base_cost),
    category: row.category || '運動套票',
    transaction_mode: row.transaction_mode || 'auto',
    force_profit: row.force_profit === null || row.force_profit === '' || row.force_profit === undefined ? null : toNumber(row.force_profit),
    expiry_years: Math.max(0, parseInt(row.expiry_years || 0, 10) || 0),
    increment_pkg_count: Boolean(row.increment_pkg_count),
    apply_new_customer_discount: Boolean(row.apply_new_customer_discount),
    new_customer_discount: toNumber(row.new_customer_discount, 98),
    apply_referral_cost: Boolean(row.apply_referral_cost),
    referral_cost: toNumber(row.referral_cost, 53),
    referral_price_override: row.referral_price_override === null || row.referral_price_override === '' || row.referral_price_override === undefined ? null : toNumber(row.referral_price_override),
    force_income_when_zero: Boolean(row.force_income_when_zero),
    keywords: cleanPackageKeywords(row),
    is_promotion: resolveIsPromotion(row),
    price_pending: resolvePricePending(row),
    cost_pending: resolveCostPending(row),
    is_active: row.is_active !== false,
    sort_order: parseInt(row.sort_order || 100, 10) || 100
  }
}

export function packageDisplayName(pkg) {
  const p = normalizeMovementPackage(pkg)
  const money = p.price_pending ? ' (價格待定)' : Number.isFinite(p.price) ? ` ($${Number(p.price).toLocaleString('en-HK', { maximumFractionDigits: 2 })})` : ''
  return `${p.emoji} ${p.label}${money}`
}

export function calculateMovementPackage(pkg, { isNewCustomer = false, isReferral = false } = {}) {
  const p = normalizeMovementPackage(pkg)
  let price = p.price
  let cost = p.base_cost

  if (isReferral && p.apply_referral_cost) {
    cost += p.referral_cost
    if (p.referral_price_override !== null) price = p.referral_price_override
  }

  if (isNewCustomer && p.apply_new_customer_discount) {
    price -= p.new_customer_discount
  }

  const profit = p.force_profit !== null ? p.force_profit : price - cost

  let type = p.transaction_mode
  if (type === 'auto') {
    type = price === 0 && cost > 0 && !p.force_income_when_zero ? 'expense' : 'income'
  }

  return {
    price,
    cost,
    profit,
    type,
    amount: type === 'expense' ? cost : price
  }
}

export async function loadMovementPackages({ includeInactive = false, ensureDefaults = true } = {}) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) throw new Error('尚未登入')

  let query = supabase
    .from('movement_package_settings')
    .select('*')
    .eq('owner_email', user.email)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (!includeInactive) query = query.eq('is_active', true)

  let { data, error } = await query
  if (error) throw error

  if (ensureDefaults && (!data || data.length === 0)) {
    const rows = DEFAULT_MOVEMENT_PACKAGES.map(pkg => {
      const { is_promotion, price_pending, cost_pending, ...rest } = pkg
      return { ...rest, keywords: keywordsWithPromotion(pkg), owner_email: user.email }
    })
    const { error: insertError } = await supabase.from('movement_package_settings').insert(rows)
    if (insertError) throw insertError

    const retry = await supabase
      .from('movement_package_settings')
      .select('*')
      .eq('owner_email', user.email)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
    if (retry.error) throw retry.error
    data = retry.data || []
  }

  if (ensureDefaults && data && data.length > 0) {
    const existingKeys = new Set(data.map(row => row.package_key))
    const missing = DEFAULT_MOVEMENT_PACKAGES.filter(pkg => POS_PACKAGE_KEYS.includes(pkg.package_key) && !existingKeys.has(pkg.package_key))
    if (missing.length > 0) {
      const rows = missing.map(pkg => {
        const { is_promotion, price_pending, cost_pending, ...rest } = pkg
        return { ...rest, keywords: keywordsWithPromotion(pkg), owner_email: user.email }
      })
      const { data: inserted, error: insertError } = await supabase.from('movement_package_settings').insert(rows).select('*')
      // Preview 唯讀保護等情況下寫入失敗：本地顯示預設款，唔阻使用
      data = insertError ? [...data, ...rows] : [...data, ...(inserted || rows)]
      data = [...data].sort((a, b) => (a.sort_order || 100) - (b.sort_order || 100))
    }
  }

  return (data || []).map(normalizeMovementPackage)
}

export async function saveMovementPackage(pkg) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) throw new Error('尚未登入')

  const p = normalizeMovementPackage(pkg)
  const payload = {
    owner_email: user.email,
    package_key: p.package_key || `custom_${Date.now()}`,
    label: p.label,
    emoji: p.emoji,
    price: p.price,
    base_cost: p.base_cost,
    category: p.category,
    transaction_mode: p.transaction_mode,
    force_profit: p.force_profit,
    expiry_years: p.expiry_years,
    increment_pkg_count: p.increment_pkg_count,
    apply_new_customer_discount: p.apply_new_customer_discount,
    new_customer_discount: p.new_customer_discount,
    apply_referral_cost: p.apply_referral_cost,
    referral_cost: p.referral_cost,
    referral_price_override: p.referral_price_override,
    force_income_when_zero: p.force_income_when_zero,
    keywords: keywordsWithPromotion(p),
    is_active: p.is_active,
    sort_order: p.sort_order
  }

  if (p.id) {
    const { data, error } = await supabase.from('movement_package_settings').update(payload).eq('id', p.id).select().single()
    if (error) throw error
    return normalizeMovementPackage(data)
  }

  const { data, error } = await supabase.from('movement_package_settings').insert([payload]).select().single()
  if (error) throw error
  return normalizeMovementPackage(data)
}

export async function setMovementPackageActive(id, isActive) {
  const { error } = await supabase.from('movement_package_settings').update({ is_active: Boolean(isActive) }).eq('id', id)
  if (error) throw error
}

export function findPackageByKeywords(packages, rawText = '') {
  const text = String(rawText).trim().toLowerCase().replace(/\s+/g, '')
  if (!text) return null

  return (packages || []).find(pkg => {
    const candidates = [pkg.label, ...(pkg.keywords || [])]
    return candidates.some(keyword => {
      const normalized = String(keyword || '').toLowerCase().replace(/\s+/g, '')
      return normalized && (text.includes(normalized) || normalized.includes(text))
    })
  }) || null
}
