// 年度團隊業績雙促銷（2026.12–2027.09）純計算邏輯
// 規則（Kwan 確認）：點數 = 逐月 VP；2026-12 VP ×2（小/大促銷都適用，只乘一次）；
// 一般組/續優組跟控制台 isTopTeam 切換（true = 續優組）。

export const DOUBLE_MONTH = '2026-12'

export const SMALL_PROMO = {
  id: 'annual-small',
  name: '✈️ 小促銷｜泰國風雲獎學金',
  periodLabel: '2026.12 – 2027.03（四個月累計）',
  startMonth: '2026-12',
  endMonth: '2027-03',
  reward: '泰國風雲獎學金 HKD 2,500',
  tiers: {
    normal: [{ threshold: 15000, label: '泰國風雲獎學金 HKD 2,500' }],
    top: [{ threshold: 20000, label: '泰國風雲獎學金 HKD 2,500' }],
  },
}

export const BIG_PROMO = {
  id: 'annual-big',
  name: '🏝️ 大促銷｜2027 年底會議＋渡假 5 天 4 夜',
  periodLabel: '2026.12 – 2027.09（十個月累計）',
  startMonth: '2026-12',
  endMonth: '2027-09',
  reward: '珠海大師班 3 天 2 夜＋門票、廣西 Club Med 3 天 2 夜',
  tiers: {
    normal: [
      { threshold: 30000, label: 'RS 特別賞 HK$5,000' },
      { threshold: 35000, label: '第一重：加發 HKD 1,500 旅遊金' },
      { threshold: 40000, label: '第二重：加發 HKD 3,000 旅遊金' },
    ],
    top: [
      { threshold: 40000, label: 'RS 特別賞 HK$5,000' },
      { threshold: 45000, label: '第一重：加發 HKD 1,500 旅遊金' },
      { threshold: 50000, label: '第二重：加發 HKD 3,000 旅遊金' },
    ],
  },
}

export function monthRange(startMonth, endMonth) {
  const months = []
  let [y, m] = startMonth.split('-').map(Number)
  const [endY, endM] = endMonth.split('-').map(Number)
  while (y < endY || (y === endY && m <= endM)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) { m = 1; y += 1 }
  }
  return months
}

function vpOf(monthlyStats, month) {
  const entry = monthlyStats?.[month]
  if (entry == null) return 0
  const raw = typeof entry === 'object' ? entry.vp : entry
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : 0
}

export function calculatePromo(monthlyStats, promo, isTopTeam) {
  const tiers = isTopTeam ? promo.tiers.top : promo.tiers.normal
  const months = monthRange(promo.startMonth, promo.endMonth).map(month => {
    const vp = vpOf(monthlyStats, month)
    const doubled = month === DOUBLE_MONTH
    return { month, vp, counted: doubled ? vp * 2 : vp, doubled }
  })
  const total = months.reduce((sum, m) => sum + m.counted, 0)
  const rawTotal = months.reduce((sum, m) => sum + m.vp, 0)
  const doubleBonus = total - rawTotal

  let achievedTier = null
  let nextTier = null
  for (const tier of tiers) {
    if (total >= tier.threshold) achievedTier = tier
    else { nextTier = tier; break }
  }
  const target = nextTier ? nextTier.threshold : tiers[tiers.length - 1].threshold
  const progressPercent = target > 0 ? Math.min(100, (total / target) * 100) : 100

  return {
    ...promo,
    tiers,
    months,
    total,
    rawTotal,
    doubleBonus,
    achievedTier,
    nextTier,
    shortfall: nextTier ? nextTier.threshold - total : 0,
    isQualified: achievedTier !== null,
    isTopTier: achievedTier !== null && nextTier === null,
    progressPercent,
  }
}

export function calculateHerbalifePromos(monthlyStats, isTopTeam) {
  return {
    small: calculatePromo(monthlyStats, SMALL_PROMO, isTopTeam),
    big: calculatePromo(monthlyStats, BIG_PROMO, isTopTeam),
  }
}

// 2026-2027 世界組大學訓練（2026.07–2027.06）
// 基本資格：連續四個月均達 2,500 VP，或期間成為新升世界組（系統無法判定，規則列明）。
// 午宴禮遇：3 星或以上積極領班（系統無法判定），或非卓越組達成連續四個月 2,500 共 2 次或 3 次。
// VIP 派對：新升領班累積 15,000 VP；非卓越組累積 30,000 VP＋新頭線領班 2/3/4 位（銀/金/白金）；
// 卓越組累積 50,000 VP＋新頭線領班 3/4/5 位。新頭線領班以控制台「領班」欄（2026.08–2027.07）合計估算。
export function calculateWorldTeamSchool(monthlyStats, isTopTeam) {
  const months = monthRange('2026-07', '2027-06').map(month => ({ month, vp: vpOf(monthlyStats, month) }))
  const total = months.reduce((s, m) => s + m.vp, 0)
  let run = 0, streakCompletions = 0, longestRun = 0
  for (const m of months) {
    run = m.vp >= 2500 ? run + 1 : 0
    longestRun = Math.max(longestRun, run)
    if (run === 4) { streakCompletions += 1; run = 0 }
  }
  const newHeadSup = monthRange('2026-08', '2027-07').reduce((s, month) => {
    const v = Number(monthlyStats?.[month]?.sup)
    return s + (Number.isFinite(v) && v > 0 ? v : 0)
  }, 0)
  const vipThreshold = isTopTeam ? 50000 : 30000
  const vipSupTiers = isTopTeam
    ? [{ sup: 3, label: '銀級' }, { sup: 4, label: '金級' }, { sup: 5, label: '白金級' }]
    : [{ sup: 2, label: '銀級' }, { sup: 3, label: '金級' }, { sup: 4, label: '白金級' }]
  const basicQualified = streakCompletions >= 1
  const lunchByStreak = !isTopTeam && streakCompletions >= 2
  const vipVpMet = total >= vipThreshold
  const vipTier = vipVpMet ? [...vipSupTiers].reverse().find(t => newHeadSup >= t.sup) || null : null
  return {
    id: 'world-team-school',
    name: '🎓 2026-2027 世界組大學訓練',
    periodLabel: '2026.07 – 2027.06',
    months, total, doubleBonus: 0,
    streakCompletions, longestRun, basicQualified, lunchByStreak,
    newHeadSup, vipThreshold, vipSupTiers, vipVpMet, vipTier,
    newSupThreshold: 15000,
    isQualified: basicQualified,
    progressPercent: Math.min(100, (Math.min(longestRun, 4) / 4) * 100),
  }
}
