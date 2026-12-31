import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculateAnnualClubReport, formatAnnualClubWhatsApp } from '../src/annualClubReport.js'

const txn = (client_id, category, created_at, extra = {}) =>
  ({ client_id, category, created_at, type: 'income', owner_email: 'me@example.com', ...extra })

const sample = () => calculateAnnualClubReport([
  txn('a', '試堂', '2026-05-03T01:00:00Z'),
  txn('a', '運動套票', '2026-05-10T01:00:00Z'),
  txn('a', '運動套票', '2026-06-10T01:00:00Z'),
  txn('a', '運動套票', '2026-06-20T01:00:00Z'),
  txn('b', '運動套票', '2025-12-01T01:00:00Z'),
  txn('b', '運動套票', '2026-01-15T01:00:00Z'),
  txn('c', '零售收入', '2026-03-02T01:00:00Z'),
  txn('c', '零售收入', '2026-04-02T01:00:00Z'),
  txn(null, '零售收入', '2026-03-05T01:00:00Z'),
  txn('d', '運動套票', '2026-03-05T01:00:00Z', { owner_email: 'other@example.com' }),
  txn('e', '試堂', '2026-03-05T01:00:00Z', { type: 'expense' })
], [
  { month: '2026-05', recruits_pc: 0, recruits_vip: 0, recruits_sup: 1 },
  { month: '2026-08', recruits_pc: 1, recruits_vip: 2, recruits_sup: 0 },
  { month: '2025-08', recruits_pc: 9, recruits_vip: 9, recruits_sup: 9 }
], 2026, 'me@example.com')

test('第1項首次體驗 = 首次試堂 + 首次開卡，重複計正常', () => {
  const r = sample()
  const may = r.months.find(m => m.month === '2026-05')
  assert.equal(may.values[0], 2)
  assert.equal(may.values[1], 1)
})

test('首次以全部歷史判定：2025 已開卡，2026 只計續卡唔計首次', () => {
  const r = sample()
  const jan = r.months.find(m => m.month === '2026-01')
  assert.equal(jan.values[1], 0)
  assert.equal(jan.values[2], 1)
})

test('續卡按月不重複人數', () => {
  const r = sample()
  assert.equal(r.months.find(m => m.month === '2026-06').values[2], 1)
})

test('新零售客戶只計首次，散客同其他用戶唔計', () => {
  const r = sample()
  assert.equal(r.totals[3], 1)
  assert.equal(r.months.find(m => m.month === '2026-03').values[1], 0)
})

test('第5/6/9項取控制台，第7/8項一律 null 唔作數', () => {
  const r = sample()
  assert.equal(r.totals[4], 1)
  assert.equal(r.totals[5], 2)
  assert.equal(r.totals[8], 1)
  assert.equal(r.totals[6], null)
  assert.equal(r.totals[7], null)
  assert.ok(r.months.every(m => m.values[6] === null && m.values[7] === null))
})

test('WhatsApp 文字版全年同單月', () => {
  const r = sample()
  const all = formatAnnualClubWhatsApp(r, 'all')
  assert.match(all, /1\. 本月首次體驗人數/)
  assert.match(all, /全年合計：2人/)
  assert.match(all, /7\. 本月由優惠客戶轉為直銷商人數\n（待補）/)
  const may = formatAnnualClubWhatsApp(r, '2026-05')
  assert.match(may, /（2026年5月）/)
  assert.match(may, /1\. 本月首次體驗人數：2人/)
  assert.match(may, /7\. 本月由優惠客戶轉為直銷商人數：—（需人手）/)
})

test('空資料唔爆，全部零', () => {
  const r = calculateAnnualClubReport(null, null, 2026)
  assert.equal(r.months.length, 12)
  assert.deepEqual(r.totals, [0, 0, 0, 0, 0, 0, null, null, 0])
})

import { resolveIsPromotion, keywordsWithPromotion, cleanPackageKeywords } from '../src/packagePromotion.js'

test('推廣套票預設：體驗卡30人次同VIP點數30點係推廣，舊資料無標記都認到', () => {
  assert.equal(resolveIsPromotion({ package_key: 'exp_30', keywords: [] }), true)
  assert.equal(resolveIsPromotion({ package_key: 'pkg_vip30', keywords: [] }), true)
  assert.equal(resolveIsPromotion({ package_key: 'pkg_10', keywords: [] }), false)
})

test('推廣開關存 keywords 標記，讀返一致，介面關鍵字唔顯示標記', () => {
  const on = { package_key: 'pkg_10', label: '10點套票', keywords: ['10點'], is_promotion: true }
  const stored = keywordsWithPromotion(on)
  assert.equal(resolveIsPromotion({ package_key: 'pkg_10', keywords: stored }), true)
  assert.deepEqual(cleanPackageKeywords({ keywords: stored }), ['10點'])
  const off = { package_key: 'exp_30', label: '體驗卡30人次', keywords: [], is_promotion: false }
  assert.equal(resolveIsPromotion({ package_key: 'exp_30', keywords: keywordsWithPromotion(off) }), false)
})

test('推廣套票交易唔計首次開卡/續卡/體驗，之後真購買先算首次', () => {
  const packages = [
    { package_key: 'exp_30', label: '體驗卡30人次', keywords: ['體驗卡30'], is_promotion: true },
    { package_key: 'pkg_10', label: '10點套票', keywords: ['10點'], is_promotion: false }
  ]
  const r = calculateAnnualClubReport([
    txn('a', '運動套票', '2026-02-01T01:00:00Z', { note: '售出 體驗卡30人次' }),
    txn('a', '運動套票', '2026-03-01T01:00:00Z', { note: '售出 10點套票' }),
    txn('a', '運動套票', '2026-04-01T01:00:00Z', { note: '售出 體驗卡30人次' }),
    txn('b', '運動套票', '2026-02-05T01:00:00Z', { note: '[批量匯入] 售出 體驗卡30人次' })
  ], [], 2026, 'me@example.com', packages)
  assert.equal(r.months.find(m => m.month === '2026-02').values[1], 0)
  assert.equal(r.months.find(m => m.month === '2026-03').values[1], 1)
  assert.equal(r.months.find(m => m.month === '2026-03').values[0], 1)
  assert.equal(r.totals[2], 0)
})

test('識別唔到款式嘅舊交易當正常購買計', () => {
  const r = calculateAnnualClubReport([
    txn('a', '運動套票', '2026-02-01T01:00:00Z', { note: '' }),
    txn('b', '運動套票', '2026-02-02T01:00:00Z', {})
  ], [], 2026, 'me@example.com', [])
  assert.equal(r.totals[1], 2)
})

test('Kwan清單：$0款全部推廣，收費款唔係推廣', () => {
  const promo = [
    { package_key: 'pkg_vip30', label: 'VIP點數30點', price: 0 },
    { package_key: 'referral_free', label: '介紹朋友贈堂', price: 0 },
    { package_key: 'exp_30', label: '體驗卡30人次', price: 0 },
    { package_key: 'pkg_1_free', label: '新增1格', price: 0 },
    { package_key: 'redeem_50', label: '50積分兌換', price: 0 },
    { package_key: 'redeem_100', label: '100積分兌換', price: 0 },
    { package_key: 'custom_1', label: '20次測量送2格', price: 0 },
    { package_key: 'custom_2', label: '推薦朋友送運動2格', price: 0 }
  ]
  for (const pkg of promo) assert.equal(resolveIsPromotion({ ...pkg, keywords: [] }), true, pkg.label)
  const paid = [
    { package_key: 'trial', label: '試堂', price: 98 },
    { package_key: 'pkg_10', label: '10點套票', price: 880 },
    { package_key: 'pkg_35', label: '35點套票', price: 2640 },
    { package_key: 'custom_3', label: '實習教練A plan', price: 880 },
    { package_key: 'custom_4', label: 'B Plan', price: 2640 }
  ]
  for (const pkg of paid) assert.equal(resolveIsPromotion({ ...pkg, keywords: [] }), false, pkg.label)
})

test('自訂$0推廣款交易排除出首次開卡', () => {
  const packages = [{ package_key: 'custom_1', label: '20次測量送2格', price: 0, keywords: [] }]
  const r = calculateAnnualClubReport([
    txn('a', '運動套票', '2026-02-01T01:00:00Z', { note: '售出 20次測量送2格', amount: 0 })
  ], [], 2026, 'me@example.com', packages)
  assert.equal(r.totals[1], 0)
  assert.equal(r.totals[0], 0)
})

import { resolvePricePending, resolveCostPending } from '../src/packagePromotion.js'
import { readFileSync } from 'node:fs'

test('POS新增款價格/成本（Kwan 2026-12-31）：全是成本賣出$0唔當推廣、唔顯示待定', () => {
  // 全是成本、賣出 0 已定：自用卡10點65/自用卡30杯195/運動格1點26/運動30點送5點844/體驗卡20點264
  const costOnly = [['自用卡10點',65],['自用卡30杯',195],['運動格1點',26],['運動30點送5點',844],['體驗卡20點(10人次)',264]]
  for (const [label, base_cost] of costOnly) {
    const row = { label, price: 0, base_cost, is_promotion: false, price_pending: false, cost_pending: false, keywords: [] }
    assert.equal(resolveIsPromotion(row), false, label)
    assert.equal(resolvePricePending(row), false, label)
    assert.equal(resolveCostPending(row), false, label)
    const stored = keywordsWithPromotion(row)
    assert.equal(resolveIsPromotion({ label, price: 0, base_cost, keywords: stored }), false, label)
    assert.equal(resolvePricePending({ label, price: 0, base_cost, keywords: stored }), false, label)
    assert.equal(resolveCostPending({ label, price: 0, base_cost, keywords: stored }), false, label)
  }
  // 賣出已定、成本待定：包場1078/促銷卡30格送8格2640/NC單杯68/NC10餐598
  const priceSet = [['包場',1078],['促銷卡30格送8格',2640],['NC卡(單杯)',68],['NC卡(10餐)',598]]
  for (const [label, price] of priceSet) {
    const row = { label, price, base_cost: 0, is_promotion: false, price_pending: false, cost_pending: true, keywords: [] }
    assert.equal(resolveIsPromotion(row), false, label)
    assert.equal(resolvePricePending(row), false, label)
    assert.equal(resolveCostPending(row), true, label)
    const stored = keywordsWithPromotion(row)
    assert.equal(resolveCostPending({ label, price, base_cost: 0, keywords: stored }), true, label)
    // 填返成本後成本待定自動清除
    assert.equal(resolveCostPending({ label, price, base_cost: 100, keywords: stored }), false, label)
  }
  // 送格/獎賞係推廣，賣出$0已定、成本待定
  for (const label of ['發佈會送2格','發佈會後開卡送3格','BZ Open Day獎賞2格']) {
    const row = { label, price: 0, base_cost: 0, is_promotion: true, price_pending: false, cost_pending: true, keywords: [] }
    assert.equal(resolveIsPromotion(row), true, label)
    assert.equal(resolvePricePending(row), false, label)
    assert.equal(resolveCostPending(row), true, label)
  }
  // 預設清單數值同促銷卡40點隱藏
  const src = readFileSync(new URL('../src/movementPackages.js', import.meta.url), 'utf8')
  for (const frag of ["label: '自用卡10點', emoji: '🎟️', price: 0, base_cost: 65",
    "label: '自用卡30杯', emoji: '🥤', price: 0, base_cost: 195",
    "label: '運動格1點', emoji: '🎟️', price: 0, base_cost: 26",
    "label: '運動30點送5點', emoji: '👑', price: 0, base_cost: 844",
    "label: '包場', emoji: '🏟️', price: 1078, base_cost: 0",
    "label: '促銷卡30格送8格', emoji: '🎟️', price: 2640, base_cost: 0",
    "label: '體驗卡20點(10人次)', emoji: '🎟️', price: 0, base_cost: 264",
    "label: 'NC卡(單杯)', emoji: '🥤', price: 68, base_cost: 0",
    "label: 'NC卡(10餐)', emoji: '🥤', price: 598, base_cost: 0",
    "keywords: ['促銷卡40點', '促銷卡40'], is_active: false"]) {
    assert.ok(src.includes(frag), frag)
  }
})
