import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculateHerbalifePromos, calculatePromo, SMALL_PROMO, BIG_PROMO, monthRange } from '../src/herbalifePromo.js'

const stats = (obj) => Object.fromEntries(Object.entries(obj).map(([m, vp]) => [m, { vp }]))

test('monthRange 跨年正確', () => {
  assert.deepEqual(monthRange('2026-12', '2027-03'), ['2026-12', '2027-01', '2027-02', '2027-03'])
  assert.equal(monthRange('2026-12', '2027-09').length, 10)
})

test('2026-12 VP ×2，小促銷同大促銷都適用，只乘一次', () => {
  const { small, big } = calculateHerbalifePromos(stats({ '2026-12': 5000 }), false)
  assert.equal(small.total, 10000)
  assert.equal(big.total, 10000)
  assert.equal(small.doubleBonus, 5000)
  assert.equal(small.months[0].counted, 10000)
})

test('期間邊界：小促銷唔計 2026-11 同 2027-04；大促銷唔計 2027-10', () => {
  const s = stats({ '2026-11': 99999, '2026-12': 1000, '2027-04': 99999, '2027-10': 99999 })
  const { small, big } = calculateHerbalifePromos(s, false)
  assert.equal(small.total, 2000)
  assert.equal(big.total, 2000 + 99999) // 2027-04 在大促銷期間內
})

test('小促銷兩組門檻', () => {
  const s = stats({ '2026-12': 5000, '2027-01': 5000 }) // 10000+5000=15000
  assert.equal(calculateHerbalifePromos(s, false).small.isQualified, true)
  const top = calculateHerbalifePromos(s, true).small
  assert.equal(top.isQualified, false)
  assert.equal(top.shortfall, 5000)
})

test('大促銷三級判定（一般組）', () => {
  const mk = (dec) => calculateHerbalifePromos(stats({ '2026-12': dec }), false).big
  assert.equal(mk(14999).achievedTier, null)
  assert.equal(mk(15000).achievedTier.threshold, 30000)
  assert.equal(mk(17500).achievedTier.threshold, 35000)
  const top = mk(20000)
  assert.equal(top.achievedTier.threshold, 40000)
  assert.equal(top.isTopTier, true)
  assert.equal(top.shortfall, 0)
  assert.equal(mk(16000).nextTier.threshold, 35000)
  assert.equal(mk(16000).shortfall, 3000)
})

test('大促銷續優組門檻', () => {
  const big = calculateHerbalifePromos(stats({ '2026-12': 20000 }), true).big // 40000
  assert.equal(big.achievedTier.threshold, 40000)
  assert.equal(big.nextTier.threshold, 45000)
})

test('缺月、零值、空字串、負數當 0', () => {
  const { small } = calculateHerbalifePromos({ '2026-12': { vp: '' }, '2027-01': { vp: -100 } }, false)
  assert.equal(small.total, 0)
  assert.equal(small.progressPercent, 0)
  assert.equal(calculatePromo(null, SMALL_PROMO, false).total, 0)
  assert.equal(calculatePromo(undefined, BIG_PROMO, true).months.length, 10)
})

test('進度百分比以下一級為目標，達最高級封頂 100', () => {
  const half = calculateHerbalifePromos(stats({ '2027-01': 7500 }), false).small
  assert.equal(half.progressPercent, 50)
  const over = calculateHerbalifePromos(stats({ '2027-01': 99999 }), false).small
  assert.equal(over.progressPercent, 100)
})

import { calculateWorldTeamSchool } from '../src/herbalifePromo.js'
test('world team school streak and vip', () => {
  const stats = {}
  for (const m of ['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12','2027-01','2027-02']) stats[m] = { vp: 3000, sup: 1 }
  const r = calculateWorldTeamSchool(stats, false)
  assert.equal(r.streakCompletions, 2)
  assert.equal(r.basicQualified, true)
  assert.equal(r.lunchByStreak, true)
  assert.equal(r.total, 24000)
  assert.equal(r.newHeadSup, 7)
})
