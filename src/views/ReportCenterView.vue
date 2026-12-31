<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useProductFundStore } from '../stores/productFundStore'
import { withProductFundCash } from '../productFundMath'
import { useMainStore } from '../stores/mainStore'
import { calculateReport, calculateTrialFunnel, reportPeriod } from '../reportMath'
import { recordedCost, reportDetailRows, reportDetailTotal, filterReportDetailRows, reportItemSummary } from '../reportDetails'
import { supabase, isReadOnlyPreview } from '../supabase'
import { downloadOwnedTransactionsBackup } from '../transactionsBackup'
import { candidatePaidTrials, planTrialCorrection, trialCorrectionRecord, sameTrialSource } from '../trialCorrection'
import { calculateAnnualClubReport, formatAnnualClubWhatsApp } from '../annualClubReport'
import { loadMovementPackages } from '../movementPackages'

const store = useMainStore()
const fund = useProductFundStore()
onMounted(() => { fund.load(true); loadClubStats(); loadClubPackages(); store.loadAllTransactions() })

// 年嘉許俱樂部報表（唯讀）：交易由 store 已載入資料計，控制台數字唯讀查詢
const clubYear = ref(new Date().getFullYear())
const clubSelection = ref('all')
const clubStats = ref([])
const clubStatsError = ref('')
const clubCopied = ref(false)
const clubYears = computed(() => {
  const now = new Date().getFullYear()
  return [now - 2, now - 1, now, now + 1]
})
async function loadClubStats() {
  clubStatsError.value = ''
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user?.email) { clubStats.value = []; return }
    const { data, error } = await supabase.from('herbalife_stats')
      .select('month, recruits_pc, recruits_vip, recruits_sup')
      .eq('user_email', session.user.email)
      .like('month', `${clubYear.value}-%`)
    if (error) throw error
    clubStats.value = data || []
  } catch (cause) {
    clubStats.value = []
    clubStatsError.value = cause?.message || '控制台數字讀取失敗'
  }
}
watch(clubYear, () => { clubSelection.value = 'all'; loadClubStats() })
const clubPackages = ref([])
async function loadClubPackages() {
  try { clubPackages.value = await loadMovementPackages({ includeInactive: true, ensureDefaults: false }) }
  catch { clubPackages.value = [] }
}
const clubReport = computed(() => calculateAnnualClubReport(
  store.transactions, clubStats.value, clubYear.value, store.session?.user?.email || '', clubPackages.value))
const clubMonthRow = computed(() => clubReport.value.months.find(r => r.month === clubSelection.value) || null)
const clubIncomplete = computed(() => store.hasMoreTxn || store.isFetchingMore || Boolean(store.transactionsLoadError))
async function copyClubWhatsApp() {
  const text = formatAnnualClubWhatsApp(clubReport.value, clubSelection.value)
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    area.remove()
  }
  clubCopied.value = true
  setTimeout(() => { clubCopied.value = false }, 2000)
}
const periodType = ref('month')
const branch = ref('全部分店')
const customStart = ref('')
const customEnd = ref('')
const showReviewOnly = ref(false)
const showAllRows = ref(false)
const refreshing = ref(false)
const correctionReview = ref(null)
const correctionConfirmed = ref(false)
const correctionBusy = ref(false)
const correctionError = ref('')
const correctionMessage = ref('')
const correctionCandidates = computed(() => correctionReview.value ?
  candidatePaidTrials(correctionReview.value, store.transactions) : [])
const correctionPlan = computed(() => {
  if (!correctionReview.value || correctionCandidates.value.length !== 1) return null
  try { return planTrialCorrection(correctionReview.value, correctionCandidates.value[0], store.transactions) }
  catch { return null }
})
const period = computed(() => reportPeriod(periodType.value, new Date(), customStart.value, customEnd.value))
const validPeriod = computed(() => periodType.value !== 'custom' ||
  Boolean(customStart.value && customEnd.value && customStart.value <= customEnd.value))
const report = computed(() => validPeriod.value ? calculateReport(withProductFundCash(store.transactions, fund.entries), period.value, branch.value) : null)
const funnel = computed(() => validPeriod.value ? calculateTrialFunnel(store.clients, period.value, branch.value) : null)
const complete = computed(() => !store.hasMoreTxn && !store.isFetchingMore && !store.transactionsLoadError && !store.clientsLoadError && !store.isSyncing && fund.loaded && !fund.loading && !fund.error)
const rowsToShow = computed(() => {
  const all = (report.value?.rows || []).filter(row => !showReviewOnly.value || row.profitNeedsReview || row.dateNeedsReview)
  return showAllRows.value ? all : all.slice(0, 12)
})
const totalRows = computed(() => (report.value?.rows || [])
  .filter(row => !showReviewOnly.value || row.profitNeedsReview || row.dateNeedsReview).length)
const activeClients = computed(() => store.clients.filter(c => c.status === 'active' &&
  (branch.value === '全部分店' || c.branch === branch.value)).length)
const formatMoney = value => value === null || value === undefined ? '—' :
  new Intl.NumberFormat('zh-HK', { style: 'currency', currency: 'HKD', maximumFractionDigits: 2 }).format(value)
const categoryLabel = kind => kind === 'income' ? '收入' : kind === 'expense' ? '支出' : '其他'
const trialTime = value => {
  const raw = String(value || '')
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)) return raw || '未填'
  const date = new Date(raw)
  return Number.isNaN(date.getTime()) ? raw : date.toLocaleString('zh-HK', { timeZone: 'Asia/Hong_Kong', hour12: false })
}

const detailDialog = ref(null)
const detailSelection = ref(null)
const detailLimit = ref(20)
const detailMode = ref('compact')
const detailQuery = ref('')
const detailSort = ref('date_desc')
const expandedDetailId = ref(null)
const detailScroll = ref(null)
const detailRows = computed(() => reportDetailRows(report.value, detailSelection.value))
const filteredDetailRows = computed(() => filterReportDetailRows(detailRows.value, detailQuery.value, detailSort.value))
const visibleDetailRows = computed(() => filteredDetailRows.value.slice(0, detailLimit.value))
const isDetailExpanded = row => detailMode.value === 'full' || expandedDetailId.value === row.id
const detailPanelId = row => `report-detail-${encodeURIComponent(String(row.id))}`
const shortDetailDate = row => {
  const [year, month, day] = String(row.day || '').split('-')
  return day ? `${Number(day)}/${Number(month)}/${year}` : '日期未填'
}

function toggleDetail(row) {
  expandedDetailId.value = expandedDetailId.value === row.id ? null : row.id
}

function setDetailMode(mode) {
  detailMode.value = mode
  expandedDetailId.value = null
}

watch([detailQuery, detailSort], async () => {
  detailLimit.value = 20
  expandedDetailId.value = null
  await nextTick()
  detailScroll.value?.scrollTo({ top: 0 })
})
const detailTotal = computed(() => reportDetailTotal(report.value, detailSelection.value))
const detailTitle = computed(() => {
  const selection = detailSelection.value
  if (selection?.scope === 'category') return `${selection.category}明細`
  return { income: '營業額明細', gross: '交易毛利明細', operating: '營運支出明細', net: '帳面淨利明細', transaction: '交易明細' }[selection?.scope] || '交易明細'
})
const detailTotalLabel = computed(() => ({ gross: '交易毛利', net: '帳面淨利', operating: '營運支出' }[detailSelection.value?.scope] || '交易金額合計'))

async function openReportDetails(scope, options = {}) {
  detailSelection.value = { scope, ...options }
  detailQuery.value = ''
  detailSort.value = 'date_desc'
  detailLimit.value = 20
  await nextTick()
  expandedDetailId.value = scope === 'transaction' ? options.id : null
  await nextTick()
  if (!detailDialog.value?.open) detailDialog.value?.showModal()
}

function closeReportDetails() {
  detailDialog.value?.close()
  detailSelection.value = null
}

onBeforeUnmount(() => detailDialog.value?.close())

async function refresh() {
  if (refreshing.value) return
  refreshing.value = true
  try {
    await store.syncAll()
    await store.loadAllTransactions()
    await fund.load(true)
  } finally { refreshing.value = false }
}

function openCorrection(row) {
  correctionReview.value = correctionReview.value?.id === row.id ? null : row
  correctionConfirmed.value = false
  correctionError.value = ''
  correctionMessage.value = ''
}

async function saveTrialCorrection(row) {
  if (isReadOnlyPreview || correctionBusy.value || !complete.value || !correctionConfirmed.value) return
  const paid = correctionCandidates.value[0]
  const plan = correctionPlan.value
  if (!paid || !plan) { correctionError.value = '配對資料已變，請重新讀取同核對。'; return }
  if (!confirm(`已核對 ${row.client_name || '呢位客戶'} 嘅兩筆紀錄屬同一次試堂？\n收費試堂：${trialTime(paid.created_at)}，利潤 HK$${plan.paidProfit.toFixed(2)}\n原調整：${trialTime(row.created_at)}，利潤 HK$${plan.adjustmentProfit.toFixed(2)}\n會先下載全份交易備份，再新增 HK$${plan.correction.toFixed(2)} 更正；原有兩筆交易不改。`)) return
  correctionBusy.value = true
  correctionError.value = ''
  let entry = null
  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user?.id || !user?.email) throw new Error('登入已失效，請重新登入。')
    const freshRows = await downloadOwnedTransactionsBackup(user)
    const freshAdjustment = freshRows.find(item => item.id === row.id)
    const freshPaid = freshRows.find(item => item.id === paid.id)
    if (!sameTrialSource(row, freshAdjustment) || !sameTrialSource(paid, freshPaid)) {
      throw new Error('原有交易喺核對期間已變；冇寫入更正，請重新讀取。')
    }
    const freshPlan = planTrialCorrection(freshAdjustment, freshPaid, freshRows)
    entry = await trialCorrectionRecord(freshAdjustment, freshPaid, freshPlan, user)
    const { data: already, error: existingError } = await supabase.from('transactions')
      .select('id').eq('id', entry.id).eq('owner_email', user.email).maybeSingle()
    if (existingError) throw existingError
    if (already) throw new Error('呢次試堂已有更正紀錄，毋須重複入帳。')
    const { data: created, error: insertError } = await supabase.from('transactions').insert(entry).select().single()
    if (insertError) throw insertError
    const { data: verified, error: verifyError } = await supabase.from('transactions')
      .select('*').eq('id', entry.id).eq('owner_email', user.email).single()
    if (verifyError || !verified || Number(verified.profit) !== entry.profit || verified.note !== entry.note) {
      throw new Error('更正已送出，但未能核實；請重新讀取帳目，勿重複操作。')
    }
    if (!store.transactions.some(item => item.id === entry.id)) store.transactions.unshift(verified || created)
    correctionReview.value = null
    correctionMessage.value = `已新增 HK$${freshPlan.correction.toFixed(2)} 試堂利潤更正；原有交易保留，備份已下載。`
  } catch (cause) {
    if (entry) {
      const { data: confirmed } = await supabase.from('transactions').select('*').eq('id', entry.id).maybeSingle()
      if (confirmed && confirmed.note === entry.note && Number(confirmed.profit) === entry.profit) {
        if (!store.transactions.some(item => item.id === entry.id)) store.transactions.unshift(confirmed)
        correctionReview.value = null
        correctionMessage.value = '已核實更正紀錄成功保存；原有交易保留。'
        return
      }
    }
    correctionError.value = cause?.message || '更正未完成，請重新讀取帳目。'
  } finally { correctionBusy.value = false }
}

function exportCsv() {
  if (!complete.value || !validPeriod.value || !report.value) return
  const quote = value => {
    const raw = String(value ?? '')
    const safe = typeof value === 'string' && /^[\s]*[=+\-@]/.test(raw) ? `'${raw}` : raw
    return `"${safe.replaceAll('"', '""')}"`
  }
  const cells = rows => rows.map(row => row.map(quote).join(',')).join('\r\n')
  const summary = [
    ['BZ 記錄器｜數據中心', `${period.value.start || '最早'} 至 ${period.value.end || '最新'}`, branch.value],
    ['計算口徑', '香港日期；收入按交易 amount；毛利按交易 profit（缺漏時才用 amount − cost）；淨利 = 毛利 − 營運支出'],
    ['營業額', report.value.income], ['交易毛利', report.value.recordedGross],
    ['營運支出', report.value.operatingExpense], ['帳面淨利', report.value.net],
    ['現金支出總額', report.value.cashExpense], ['庫存採購及已計提舖頭款', report.value.excludedExpense],
    ['收入筆數', report.value.incomeCount], ['支出筆數', report.value.expenseCount],
    ['缺少利潤資料', report.value.missingProfit], ['未填成本欄位', report.value.missingCost],
    ['利潤資料待核對', report.value.profitReview], ['試堂收費與調整可能重複', report.value.trialOverlapReview], ['日期待核對', report.value.dateReview],
    [], ['日期（香港）', '類型', '分類', '分店', '客戶', '金額', '交易利潤', '核對狀態', '備註']
  ]
  const details = report.value.rows.map(t => [t.day, categoryLabel(t.kind), t.category || '未分類',
    t.branch || '', t.client_name || '', t.amount, t.profit,
    [t.trialOverlap ? '試堂利潤可能重複' : t.profitNeedsReview ? '利潤' : '', t.dateNeedsReview ? '日期' : ''].filter(Boolean).join('、'), t.note || ''])
  const csv = '\ufeff' + cells([...summary, ...details])
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `BZ-數據中心-${period.value.start || 'all'}-${period.value.end || 'all'}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<template>
  <main class="bz-report">
    <header class="report-hero">
      <div class="hero-leaf" aria-hidden="true">✦</div>
      <p class="eyebrow">BZ RECORDS · DATA CENTER</p>
      <h1>數據中心</h1>
      <p>每個數字都有來源，帳目未齊會清楚標示。</p>
      <div class="report-filters">
        <label>期間<select v-model="periodType" @change="showAllRows=false">
          <option value="today">今日</option><option value="week">最近 7 日</option>
          <option value="month">本月</option><option value="last_month">上月</option>
          <option value="all">全部紀錄</option><option value="custom">自訂日期</option>
        </select></label>
        <label>分店<select v-model="branch" @change="showAllRows=false">
          <option>全部分店</option><option>佐敦</option><option>觀塘</option><option>中環</option>
        </select></label>
      </div>
      <div v-if="periodType === 'custom'" class="custom-dates">
        <label>由<input v-model="customStart" type="date"></label>
        <label>至<input v-model="customEnd" type="date"></label>
      </div>
      <div class="hero-actions">
        <span>{{ period.start || '最早' }} — {{ period.end === period.start ? '今日' : period.end || '最新' }} · {{ branch }}</span>
        <div><button type="button" :disabled="refreshing" @click="refresh">{{ refreshing ? '讀取中…' : '重新讀取' }}</button>
          <button type="button" :disabled="!complete || !validPeriod" @click="exportCsv">匯出明細</button></div>
      </div>
    </header>

    <div class="report-alert"><button type="button" @click="store.view='product-fund'">產品預留／補貨及每月宣傳 ›</button><span>補貨列入現金支出，唔會重扣套票利潤。</span></div>
    <div v-if="fund.error" class="report-alert amber" role="alert">產品補貨紀錄讀取失敗：{{ fund.error }}。現金支出可能未齊，請重新讀取。</div>

    <div v-if="!validPeriod" class="report-alert">請選擇有效嘅開始同結束日期。</div>
    <template v-else>
      <button type="button" class="hero-metric metric-card" aria-labelledby="net-heading" aria-haspopup="dialog" @click="openReportDetails('net')">
        <span><span class="eyebrow">{{ period.label }} · {{ branch }}</span><span id="net-heading" class="net-heading">{{ report.profitReview || report.missingCost || report.missingProfit || report.dateReview || !complete ? '帳面淨利（暫算）' : '帳面淨利' }}</span>
          <span class="net-description">按已保存交易計算；不將庫存採購或已計入銷售成本嘅舖頭付款重複扣減。</span></span>
        <strong>{{ formatMoney(report.net) }}</strong>
        <small v-if="!complete">資料未齊 · 暫列</small>
        <small v-else-if="report.net === null">{{ report.missingProfit }} 筆利潤待補</small>
        <small v-else-if="report.profitReview || report.dateReview">按現有帳目暫算 · {{ report.profitReview + report.dateReview }} 筆待核對</small>
        <small class="metric-hint">睇明細 ›</small>
      </button>

      <div v-if="!complete" class="report-alert" role="status">
        <strong>{{ store.transactionsLoadError || store.clientsLoadError ? '資料讀取失敗' : '正在載入完整紀錄' }}</strong>
        <span>現時顯示 {{ store.transactions.length }} 筆交易；{{ store.transactionsLoadError || store.clientsLoadError || '未完成前，以下數字只供參考，匯出暫停。' }}</span>
      </div>
      <div v-if="report.missingProfit || report.missingCost || report.profitReview || report.dateReview" class="report-alert amber" role="status">
        <strong>有資料需要核對</strong>
        <span v-if="report.missingProfit">{{ report.missingProfit }} 筆收入冇利潤亦冇成本，淨利暫不顯示。</span>
        <span v-if="report.missingCost">{{ report.missingCost }} 筆收入未填成本欄位；已記錄嘅利潤照計，但請核對。</span>
        <span v-if="report.profitReview">{{ report.profitReview }} 筆收入需要核對；以下淨利只係按已存帳目暫算，未完成對帳。</span>
        <span v-if="report.trialOverlapReview">其中 {{ report.trialOverlapReview }} 筆未開卡調整連同較早嘅收費試堂利潤，未能對上整次試堂總利潤。普通試堂目標 HK$44.60；請先核對，系統不會暗中改舊帳。</span>
        <span v-if="report.dateReview">{{ report.dateReview }} 筆交易日期異常，請核對原始紀錄。</span>
      </div>

      <section class="metric-grid" aria-label="財務摘要">
        <button type="button" class="metric-card" aria-haspopup="dialog" @click="openReportDetails('income')"><span>01 · 營業額</span><strong>{{ formatMoney(report.income) }}</strong><small>{{ report.incomeCount }} 筆收入交易 · 睇明細 ›</small></button>
        <button type="button" class="metric-card" aria-haspopup="dialog" @click="openReportDetails('gross')"><span>02 · 交易毛利</span><strong>{{ formatMoney(report.recordedGross) }}</strong><small>查看每筆交易嘅毛利 ›</small></button>
        <button type="button" class="metric-card" aria-haspopup="dialog" @click="openReportDetails('operating')"><span>03 · 營運支出</span><strong>{{ formatMoney(report.operatingExpense) }}</strong><small>查看計入淨利嘅支出 ›</small></button>
      </section>

      <section class="report-card equation" aria-label="計算方法">
        <div><span>計算方法</span><b>交易毛利 − 營運支出 = 帳面淨利</b></div>
        <p>{{ formatMoney(report.recordedGross) }} − {{ formatMoney(report.operatingExpense) }} = {{ formatMoney(report.net) }}</p>
        <small>另外有 {{ formatMoney(report.excludedExpense) }} 現金支出屬「產品採購／支付30%」，已列入現金流水，避免同銷售交易內嘅成本重複扣利潤。現金支出總額：{{ formatMoney(report.cashExpense) }}。</small>
      </section>

      <section class="report-columns">
        <article class="report-card">
          <div class="section-heading"><div><p class="eyebrow">WHERE THE MONEY CAME FROM</p><h2>收入來源</h2></div><span>{{ report.incomeCount }} 筆</span></div>
          <button v-for="item in report.categories.filter(x => x.kind === 'income').sort((a,b)=>b.amount-a.amount)" :key="item.category" type="button" class="category-row" aria-haspopup="dialog" @click="openReportDetails('category', { kind: 'income', category: item.category })">
            <span class="category-name">{{ item.category }}<small>{{ item.count }} 筆 · 睇明細 ›</small></span><b>{{ formatMoney(item.amount) }}</b>
          </button><p v-if="!report.incomeCount" class="empty-note">呢個期間未有收入紀錄。</p>
        </article>
        <article class="report-card">
          <div class="section-heading"><div><p class="eyebrow">WHERE THE MONEY WENT</p><h2>支出分布</h2></div><span>{{ report.expenseCount }} 筆</span></div>
          <button v-for="item in report.categories.filter(x => x.kind === 'expense').sort((a,b)=>b.amount-a.amount)" :key="item.category" type="button" class="category-row" aria-haspopup="dialog" @click="openReportDetails('category', { kind: 'expense', category: item.category })">
            <span class="category-name">{{ item.category }}<small>{{ item.count }} 筆 · {{ ['產品採購','支付30%'].includes(item.category) ? '現金流水，淨利不重扣' : '計入營運支出' }} · 睇明細 ›</small></span><b>{{ formatMoney(item.amount) }}</b>
          </button><p v-if="!report.expenseCount" class="empty-note">呢個期間未有支出紀錄。</p>
        </article>
      </section>

      <section class="report-card">
        <div class="section-heading"><div><p class="eyebrow">CUSTOMERS · VERIFIED ONLY</p><h2>客戶與試堂</h2></div><span>目前正式客戶 {{ activeClients }}</span></div>
        <p class="section-note">試堂結果只按客戶檔案明確記錄計算；未填結果唔會當作已出席。</p>
        <div class="funnel-grid">
          <div><span>已預約</span><strong>{{ funnel.booked }}</strong></div>
          <div><span>已出席</span><strong>{{ funnel.attended }}</strong></div>
          <div><span>成功開卡</span><strong>{{ funnel.opened }}</strong></div>
          <div><span>開卡率</span><strong>{{ funnel.conversion === null ? '—' : funnel.conversion + '%' }}</strong></div>
        </div>
        <p class="section-note">{{ funnel.pending }} 位待填／待核對結果 · {{ funnel.noShow }} 位已記錄未出席。開卡率 = 成功開卡 ÷ 已確認出席；舊客首筆交易唔會自動當新客。</p>
        <div class="sales-strip"><span>套票交易：新開 <b>{{ report.packages.new }}</b></span><span>續卡 <b>{{ report.packages.renewal }}</b></span><span>未標明 <b>{{ report.packages.unknown }}</b></span></div>
      </section>


      <section class="report-card club-card" aria-label="年嘉許俱樂部報表">
        <div class="section-heading"><div><p class="eyebrow">ANNUAL CLUB REPORT</p><h2>年嘉許俱樂部報表</h2></div><span>唯讀計算</span></div>
        <div class="club-filters">
          <label>年份<select v-model.number="clubYear">
            <option v-for="y in clubYears" :key="y" :value="y">{{ y }} 年</option>
          </select></label>
          <label>月份<select v-model="clubSelection">
            <option value="all">全年（1–12 月）</option>
            <option v-for="row in clubReport.months" :key="row.month" :value="row.month">{{ Number(row.month.slice(5, 7)) }} 月</option>
          </select></label>
          <button type="button" class="club-copy" @click="copyClubWhatsApp">{{ clubCopied ? '已複製 ✓' : '複製 WhatsApp 文字' }}</button>
        </div>
        <p v-if="clubIncomplete" class="section-note" role="status">交易紀錄載入中或未齊，以下數字暫算，載入完成後自動更新。</p>
        <p v-if="clubStatsError" class="section-note" role="alert">逐月控制台數字讀取失敗（{{ clubStatsError }}），第 5、6、9 項暫列 0，請重新讀取。</p>
        <div v-if="clubSelection === 'all'" class="club-table-wrap">
          <table class="club-table">
            <thead><tr><th>項目</th><th v-for="m in 12" :key="m">{{ m }}月</th><th>全年合計</th></tr></thead>
            <tbody>
              <tr v-for="(item, i) in clubReport.items" :key="item">
                <th>{{ i + 1 }}. {{ item }}</th>
                <td v-for="row in clubReport.months" :key="row.month">{{ row.values[i] === null ? '—' : row.values[i] }}</td>
                <td class="club-total">{{ clubReport.totals[i] === null ? '—（需人手）' : clubReport.totals[i] }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <table v-else class="club-table club-single">
          <tbody>
            <tr v-for="(item, i) in clubReport.items" :key="item">
              <th>{{ i + 1 }}. {{ item }}</th>
              <td>{{ clubMonthRow && clubMonthRow.values[i] !== null ? clubMonthRow.values[i] + ' 人' : '—（需人手）' }}</td>
            </tr>
          </tbody>
        </table>
        <p class="section-note">第 1 項首次體驗 = 首次試堂人數 + 首次開卡人數（同一人兩邊都計）；首次以全部歷史判定；推廣套票（設定入面標記）唔計購買次數／續卡；第 5、6、9 項取逐月控制台填寫數字；第 7、8 項系統冇身份變更歷史，需人手查公司後台補。報表只讀，唔會更改任何資料。</p>
      </section>
      <section class="report-card ledger">
        <div class="section-heading"><div><p class="eyebrow">AUDIT TRAIL</p><h2>交易明細</h2></div><span>{{ totalRows }} 筆</span></div>
        <button type="button" class="review-filter" :aria-pressed="showReviewOnly" @click="showReviewOnly = !showReviewOnly; showAllRows = false">{{ showReviewOnly ? '顯示全部紀錄' : '只睇待核對紀錄' }}</button>
        <p v-if="correctionError" class="report-alert" role="alert">{{ correctionError }}</p>
        <p v-if="correctionMessage" class="report-alert amber" role="status">{{ correctionMessage }}</p>
        <div v-for="row in rowsToShow" :key="row.id" class="ledger-entry">
          <button type="button" class="ledger-row ledger-open" aria-haspopup="dialog" @click="openReportDetails('transaction', { id: row.id })">
            <span><b>{{ row.category || '未分類' }} <small v-if="row.profitNeedsReview || row.dateNeedsReview">⚠️ {{ row.trialOverlap ? '試堂利潤可能重複' : '待核對' }}</small></b><span>{{ row.day }} · {{ row.branch || '未填分店' }} · {{ row.client_name || '未記名' }}</span><small class="ledger-detail-hint">睇交易明細 ›</small></span>
            <span class="ledger-amount" :class="row.kind"><b>{{ row.kind === 'expense' ? '−' : '+' }}{{ formatMoney(row.amount) }}</b><small v-if="row.kind === 'income'">交易利潤 {{ formatMoney(row.profit) }}</small><small v-else-if="row.excluded">淨利不重扣</small></span>
          </button>
          <button v-if="row.trialOverlap && complete" class="correction-open" type="button" @click="openCorrection(row)">{{ correctionReview?.id === row.id ? '收起核對' : '核對試堂利潤' }}</button>
          <div v-if="correctionReview?.id === row.id" class="correction-panel">
            <strong>核對同一次試堂</strong>
            <p>只有你確認兩筆屬同一次試堂，先會新增更正紀錄；原有交易保留。</p>
            <p v-if="correctionCandidates.length !== 1">找到 {{ correctionCandidates.length }} 筆可能相關收費紀錄，未能唯一配對；請先人手核對帳目。</p>
            <template v-else-if="correctionPlan">
              <p>收費：{{ trialTime(correctionCandidates[0].created_at) }} · {{ correctionCandidates[0].branch || '分店未填' }} · 收入 {{ formatMoney(correctionCandidates[0].amount) }} · 利潤 {{ formatMoney(correctionPlan.paidProfit) }}</p>
              <p>原調整：{{ trialTime(row.created_at) }} · 利潤 {{ formatMoney(correctionPlan.adjustmentProfit) }}。目前合計 {{ formatMoney(correctionPlan.currentTotal) }}；目標 {{ formatMoney(correctionPlan.target) }}；需補 {{ formatMoney(correctionPlan.correction) }}。</p>
              <p v-if="!correctionCandidates[0].branch">原收費冇分店，更正會跟原收費列作「未填分店」；請同時核對原收費分店。</p>
              <label><input v-model="correctionConfirmed" type="checkbox">我已核對，兩筆紀錄屬同一次試堂</label>
              <button type="button" :disabled="isReadOnlyPreview || !correctionConfirmed || correctionBusy" @click="saveTrialCorrection(row)">{{ isReadOnlyPreview ? '預覽版只供核對' : correctionBusy ? '備份及核實中…' : '下載備份並新增更正' }}</button>
            </template>
            <p v-else>現有資料未能安全計算更正，請先核對收費、成本同原調整。</p>
          </div>
        </div>
        <p v-if="!totalRows" class="empty-note">{{ showReviewOnly ? '呢個期間冇待核對紀錄。' : '呢個期間未有交易紀錄。' }}</p>
        <button v-if="!showAllRows && totalRows > 12" class="show-more" type="button" @click="showAllRows=true">顯示其餘 {{ totalRows - 12 }} 筆</button>
      </section>
      <p class="report-foot">數字取自你帳戶內已載入交易，按香港日期同選定分店統計。報表唔會更改任何帳目或客戶資料。</p>
    </template>
    <Teleport to="body">
      <dialog ref="detailDialog" class="report-detail-dialog" aria-labelledby="report-detail-title" @click.self="closeReportDetails" @close="detailSelection = null">
        <div class="report-dialog-content">
          <header class="detail-heading">
            <div><p class="eyebrow">{{ period.label }} · {{ branch }}</p><h2 id="report-detail-title">{{ detailTitle }}</h2></div>
            <button type="button" class="detail-close" aria-label="關閉明細" autofocus @click="closeReportDetails">✕</button>
          </header>
          <div class="detail-summary">
            <div><span>{{ detailTotalLabel }}{{ detailQuery.trim() ? '（全部）' : '' }}</span><strong>{{ formatMoney(detailTotal) }}</strong></div><span>{{ detailRows.length }} 筆交易</span>
          </div>
          <div class="detail-toolbar">
            <div class="detail-search"><input v-model="detailQuery" type="search" aria-label="搜尋交易明細" placeholder="搜尋客戶、產品、收款人…"><button v-if="detailQuery" type="button" aria-label="清除明細搜尋" @click="detailQuery = ''">✕</button></div>
            <select v-model="detailSort" aria-label="明細排序">
              <option value="date_desc">日期：新至舊</option><option value="date_asc">日期：舊至新</option>
              <option value="amount_desc">金額：高至低</option><option value="amount_asc">金額：低至高</option>
              <option value="profit_desc">利潤：高至低</option><option value="profit_asc">利潤：低至高</option>
            </select>
            <div class="detail-view-switch" role="group" aria-label="明細顯示方式">
              <button type="button" :aria-pressed="detailMode === 'compact'" @click="setDetailMode('compact')">精簡</button>
              <button type="button" :aria-pressed="detailMode === 'full'" @click="setDetailMode('full')">完整</button>
            </div>
          </div>
          <div v-if="detailQuery.trim()" class="detail-search-status" role="status">找到 {{ filteredDetailRows.length }} / {{ detailRows.length }} 筆交易</div>
          <div ref="detailScroll" class="detail-scroll" :class="{ 'full-view': detailMode === 'full' }">
            <p v-if="!complete" class="report-alert" role="status">資料仍在載入，以下先列已讀取紀錄。</p>
            <p v-if="detailSelection?.scope === 'net'" class="detail-note">收入按交易毛利計算，再扣營運支出；產品採購及已計入成本嘅付款不重複扣減。</p>
            <p v-if="!filteredDetailRows.length" class="empty-note" role="status">{{ detailQuery.trim() ? '搵唔到符合搜尋嘅交易，試吓其他姓名或產品。' : '呢個期間同分店冇相關交易紀錄。' }}</p>
            <div v-if="filteredDetailRows.length" class="detail-columns" aria-hidden="true"><span>客戶／日期</span><span>購買項目</span><span>金額</span><span>交易利潤</span><span></span></div>
            <article v-for="row in visibleDetailRows" :key="row.id" class="detail-transaction" :class="{ expanded: isDetailExpanded(row) }">
              <button type="button" class="detail-compact-row" :aria-expanded="isDetailExpanded(row)" :aria-controls="detailPanelId(row)" :disabled="detailMode === 'full'" @click="toggleDetail(row)">
                <span class="detail-person"><strong>{{ row.client_name || '未記名' }}</strong><small>{{ shortDetailDate(row) }} · {{ row.branch || '未填分店' }}</small></span>
                <span class="detail-item" :title="reportItemSummary(row)"><span>{{ reportItemSummary(row) }}</span><small>{{ row.category || '未分類' }}<span v-if="row.profitNeedsReview || row.dateNeedsReview" class="compact-review"> · 待核對</span></small></span>
                <span class="detail-amount"><strong :class="row.kind">{{ row.kind === 'expense' ? '−' : '+' }}{{ formatMoney(row.amount) }}</strong><small class="mobile-profit">{{ row.kind === 'income' ? '利潤 ' + formatMoney(row.profit) : row.excluded ? '淨利不重扣' : '營運支出' }}</small></span>
                <span class="detail-margin">{{ row.kind === 'income' ? formatMoney(row.profit) : row.excluded ? '淨利不重扣' : '—' }}</span>
                <span class="detail-chevron" aria-hidden="true">{{ isDetailExpanded(row) ? '⌃' : '⌄' }}</span>
              </button>
              <div v-if="isDetailExpanded(row)" :id="detailPanelId(row)" class="detail-expanded">
              <dl class="detail-facts">
                <div><dt>日期／時間</dt><dd>{{ trialTime(row.created_at) }}</dd></div>
                <div><dt>分店</dt><dd>{{ row.branch || '未填分店' }}</dd></div>
                <div><dt>客戶</dt><dd>{{ row.client_name || '未記名' }}</dd></div>
                <div><dt>收款／處理人</dt><dd>{{ row.staff || row.handled_by || '未記錄' }}</dd></div>
                <template v-if="row.kind === 'income'">
                  <div><dt>成本</dt><dd>{{ recordedCost(row) === null ? '未填成本' : formatMoney(recordedCost(row)) }}</dd></div>
                  <div><dt>交易利潤</dt><dd>{{ formatMoney(row.profit) }}</dd></div>
                </template>
              </dl>
              <div class="detail-note-box"><b>項目／備註</b><p>{{ row.note || row.product_name || '未填寫' }}</p></div>
              <p v-if="row.excluded" class="detail-note">此項已列入現金流水，淨利不重扣。</p>
              <p v-if="row.profitNeedsReview || row.dateNeedsReview" class="detail-review">{{ row.trialOverlap ? '試堂利潤可能重複，請核對原始紀錄。' : '此筆資料待核對。' }}</p>
              </div>
            </article>
            <button v-if="filteredDetailRows.length > detailLimit" type="button" class="show-more" @click="detailLimit += 20">顯示更多（尚有 {{ filteredDetailRows.length - detailLimit }} 筆）</button>
          </div>
        </div>
      </dialog>
    </Teleport>
  </main>
</template>

<style scoped>
.bz-report{max-width:1060px;margin:auto;padding:20px 20px 150px;color:#3d332b;font-family:inherit}.eyebrow{margin:0 0 7px;color:#9c6c50;font-size:11px;font-weight:900;letter-spacing:.15em}.report-hero{position:relative;overflow:hidden;background:linear-gradient(130deg,#b76f4d,#cb926d);color:#fff;border-radius:29px;padding:28px 30px;box-shadow:0 18px 38px #a46b4433}.report-hero .eyebrow{color:#ffe7d1}.report-hero h1{font-size:clamp(29px,5vw,42px);line-height:1.1;margin:0 0 9px}.report-hero p:not(.eyebrow){margin:0 0 23px;opacity:.94}.hero-leaf{position:absolute;right:-22px;top:-58px;font-size:180px;color:#fff2;pointer-events:none}.report-filters,.custom-dates{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:11px}.report-filters label,.custom-dates label{font-size:12px;font-weight:800;color:#ffebdc}.report-filters select,.custom-dates input{display:block;width:100%;margin-top:6px;padding:12px 14px;border:1px solid #ead5c5;border-radius:13px;background:#fffbf7;color:#514338;font-size:15px;font-weight:800;min-width:0}.custom-dates{margin-top:11px}.hero-actions{position:relative;display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:15px;font-size:12px;font-weight:700}.hero-actions>div{display:flex;gap:8px}.hero-actions button{border:1px solid #ffffff8c;border-radius:11px;background:#ffffff25;color:#fff;padding:8px 11px;font-weight:800;white-space:nowrap}.hero-actions button:disabled{opacity:.55}.report-alert{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:16px;padding:13px 16px;border-radius:15px;background:#f9e4d9;color:#8d4a2e;font-size:13px}.report-alert.amber{background:#faf1d9;color:#775821}.hero-metric{display:flex;gap:16px;justify-content:space-between;align-items:center;margin:20px 0 12px;border-radius:25px;padding:25px 28px;background:#777e58;color:#fff;box-shadow:0 13px 28px #747c4630}.hero-metric .eyebrow{color:#e9edce}.hero-metric .net-heading{margin:0 0 7px;font-size:20px}.hero-metric .net-description{max-width:480px;margin:0;color:#f6f6e7;font-size:12px;line-height:1.5}.hero-metric strong{font-size:clamp(29px,5vw,43px);white-space:nowrap}.hero-metric small{font-weight:800}.metric-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:0 0 13px}.metric-grid .metric-card,.report-card{background:#fffcf8;border:1px solid #eadfd3;border-radius:22px;box-shadow:0 8px 24px #9b6e4812}.metric-grid .metric-card{padding:19px}.metric-grid span{display:block;color:#8d765f;font-size:12px;font-weight:900}.metric-grid strong{display:block;margin:10px 0 5px;font-size:clamp(20px,3vw,29px);color:#a85d3e;overflow-wrap:anywhere}.metric-grid small{display:block;color:#8d8277;font-size:11px;line-height:1.4}.report-card{padding:22px;margin-bottom:14px}.equation{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap;background:#f4eadf}.equation div span{display:block;font-size:11px;color:#9b6d4a;font-weight:900;margin-bottom:4px}.equation div b{font-size:15px}.equation p{font-weight:900;color:#a65e3e;margin:0}.equation small{width:100%;color:#776b60;line-height:1.5}.report-columns{display:grid;grid-template-columns:1fr 1fr;gap:14px}.section-heading{display:flex;align-items:end;justify-content:space-between;gap:10px;margin-bottom:15px}.section-heading h2{margin:0;font-size:20px}.section-heading>span{color:#8d7768;font-size:12px;font-weight:800;white-space:nowrap}.category-row{display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid #f0e7de;padding:12px 0}.category-row small{display:block;margin-top:3px;color:#9a8d81;font-weight:600}.category-row b{color:#9d6146;white-space:nowrap}.section-note,.empty-note{color:#84786c;font-size:12px;line-height:1.5}.funnel-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:15px 0}.funnel-grid div{padding:13px;border:1px solid #e8ddca;border-radius:16px;background:#f8f4e9;text-align:center}.funnel-grid span{display:block;color:#7b765d;font-size:11px;font-weight:900}.funnel-grid strong{display:block;margin-top:4px;color:#666e47;font-size:26px}.sales-strip{display:flex;gap:8px;flex-wrap:wrap;margin-top:15px}.sales-strip span{padding:8px 11px;border-radius:999px;background:#f4ede5;color:#725440;font-size:12px}.sales-strip b{font-size:15px}.ledger-row{display:flex;justify-content:space-between;align-items:center;gap:12px;border-top:1px solid #f0e7de;padding:13px 0}.ledger-row>span:first-child{min-width:0}.ledger-row b{display:block;font-size:13px}.ledger-row span,.ledger-amount small{display:block;color:#95867a;font-size:11px;margin-top:3px}.ledger-amount{text-align:right;white-space:nowrap}.ledger-amount.income b{color:#6e7c4f}.ledger-amount.expense b{color:#b36c4d}.show-more{border:0;background:none;color:#ad6745;font-weight:900}.show-more{display:block;margin:10px auto 0;padding:9px}.report-foot{color:#9a8d81;font-size:11px;text-align:center;line-height:1.5}
.review-filter{margin:-3px 0 11px;padding:8px 11px;border:1px solid #dfcdbb;border-radius:11px;background:#fbf2e8;color:#986247;font-size:12px;font-weight:900}
@media(max-width:600px){.bz-report{padding:13px 13px 115px}.report-hero{padding:18px;border-radius:24px}.report-hero h1{margin-bottom:4px}.report-hero p:not(.eyebrow){margin-bottom:14px}.report-filters select,.custom-dates input{padding:9px 12px}.hero-actions{align-items:flex-start;flex-direction:column;margin-top:10px}.hero-actions>span{display:none}.hero-actions>div{width:100%}.hero-actions button{flex:1}.hero-metric{display:block;margin-top:15px;padding:12px 17px}.hero-metric .net-heading{margin-bottom:3px}.hero-metric .net-description{display:none}.hero-metric strong{display:block;margin-top:3px}.metric-grid{grid-template-columns:1fr 1fr;gap:8px}.metric-grid .metric-card{padding:13px}.metric-grid .metric-card:first-child{grid-column:1/-1}.metric-grid strong{margin:7px 0;font-size:23px}.report-columns{grid-template-columns:1fr;gap:0}.report-card{padding:17px}.funnel-grid{grid-template-columns:1fr 1fr;gap:8px}.ledger-row span{white-space:normal}.ledger-amount{max-width:45%;white-space:normal}}
@media(max-width:340px){.report-filters select,.custom-dates input{font-size:13px;padding:10px 7px}.metric-grid strong{font-size:20px}.section-heading h2{font-size:18px}}
.ledger-entry{border-top:1px solid #f0e7de}.ledger-entry .ledger-row{border-top:0}.correction-open{display:block;margin-top:7px;border:0;background:none;padding:0;color:#ae6745;font-size:12px;font-weight:800;text-decoration:underline}.correction-panel{display:grid;gap:9px;margin:0 0 14px;padding:14px;border:1px solid #e7d5c5;border-radius:14px;background:#fff9f2;font-size:12px;line-height:1.5}.correction-panel p{margin:0}.correction-panel label{display:flex;gap:7px;align-items:flex-start;font-weight:800}.correction-panel input{accent-color:#b86e4a}.correction-panel>button{justify-self:start;border:0;border-radius:10px;background:#b86e4a;color:#fff;padding:10px 14px;font:inherit;font-weight:800}.correction-panel>button:disabled{opacity:.55}

/* Report cards open a top-layer dialog above the app header and navigation. */
.metric-card{width:100%;font:inherit;text-align:left;cursor:pointer;appearance:none}
.hero-metric.metric-card{border:0}.hero-metric .net-heading{font-weight:800}.hero-metric .eyebrow,.net-heading,.net-description{display:block}
.hero-metric .metric-hint{flex-shrink:0}.metric-card:focus-visible,.category-row:focus-visible,.ledger-open:focus-visible,.detail-close:focus-visible,.show-more:focus-visible{outline:3px solid #a86543;outline-offset:4px}
.category-row{width:100%;background:none;border:0;border-top:1px solid #f0e7de;font:inherit;text-align:left;cursor:pointer}.category-name{color:#45392f;font-weight:900;min-width:0}
.ledger-open>span:first-child{color:#3d332b}.ledger-open{width:100%;font:inherit;text-align:left;background:none;border:0;color:inherit;cursor:pointer}.ledger-row .ledger-detail-hint{display:block;margin-top:5px;color:#a86543;font-size:11px;font-weight:700}
/* Compact rows keep several customers visible; original fields stay in the expansion. */
.report-detail-dialog{width:calc(100% - 32px);max-width:1020px;max-height:calc(100dvh - 32px);margin:auto;padding:0;border:1px solid #e3d3c5;border-radius:22px;background:#fffaf5;color:#3d332b;font-family:inherit;box-shadow:0 24px 80px #35271f40;overflow:hidden}
.report-detail-dialog::backdrop{background:#36271e80;backdrop-filter:blur(3px)}
.report-dialog-content{display:flex;flex-direction:column;max-height:calc(100dvh - 34px);min-height:0}
.detail-heading{display:flex;flex-shrink:0;gap:12px;align-items:center;justify-content:space-between;padding:16px 20px 10px}.detail-heading h2{font-size:20px;margin:0;overflow-wrap:anywhere}.detail-heading .eyebrow{font-size:11px;letter-spacing:.04em;margin-bottom:3px}
.detail-close{flex-shrink:0;width:34px;height:34px;border:0;border-radius:50%;background:#f0e5da;color:#695447;font-size:16px;cursor:pointer}
.detail-summary{display:flex;flex-shrink:0;gap:12px;align-items:center;justify-content:space-between;margin:0 20px 10px;padding:9px 12px;border-radius:11px;background:#f1ecdf}.detail-summary>div{display:flex;gap:12px;align-items:baseline;min-width:0;flex-wrap:wrap}.detail-summary span{font-size:12px;color:#7b725f}.detail-summary>span{white-space:nowrap}.detail-summary strong{font-size:22px;color:#6c7750;line-height:1.25}
.detail-toolbar{display:flex;flex-shrink:0;gap:9px;padding:0 20px 11px;align-items:center}.detail-search{display:flex;position:relative;flex:1;min-width:100px}.detail-search input,.detail-toolbar select{box-sizing:border-box;min-width:0;height:36px;border:1px solid #e2d4c7;border-radius:9px;background:#fffdf9;color:#514338;font:inherit;font-size:13px}.detail-search input{width:100%;padding:7px 32px 7px 11px}.detail-search input::-webkit-search-cancel-button{appearance:none}.detail-search>button{position:absolute;right:5px;top:4px;width:28px;height:28px;border:0;background:none;color:#8d7563;cursor:pointer}.detail-toolbar select{padding:6px 8px;max-width:145px}.detail-view-switch{display:flex;flex-shrink:0;border:1px solid #ddcdbd;border-radius:9px;overflow:hidden}.detail-view-switch button{height:34px;min-width:52px;padding:6px 10px;border:0;background:#fffdf9;color:#8b6c55;font:inherit;font-size:13px;cursor:pointer}.detail-view-switch button[aria-pressed="true"]{background:#a86645;color:#fff;font-weight:800}.detail-search-status{flex-shrink:0;font-size:12px;color:#8b735f;padding:0 20px 9px}
.detail-scroll{overflow-y:auto;overscroll-behavior:contain;padding:0 20px 16px;min-height:0}.detail-scroll>.report-alert{margin-top:0}.detail-scroll>.detail-note{margin:0 0 9px}
.detail-columns,.detail-compact-row{display:grid;grid-template-columns:minmax(125px,1.05fr) minmax(130px,1.5fr) 120px 100px 18px;gap:12px;align-items:center}.detail-columns{position:sticky;top:0;z-index:1;padding:9px 10px;background:#f3ece3;color:#8a7562;font-size:11px;font-weight:700;border-radius:8px}.detail-columns>span:nth-child(3),.detail-columns>span:nth-child(4){text-align:right}
.detail-transaction{border-bottom:1px solid #eadfd3}.detail-compact-row{box-sizing:border-box;width:100%;min-height:62px;padding:10px;border:0;background:transparent;font:inherit;text-align:left;color:inherit;cursor:pointer}.detail-compact-row:hover{background:#f6efe6}.detail-compact-row:disabled{opacity:1;color:inherit;cursor:default}.detail-compact-row:focus-visible,.detail-view-switch button:focus-visible,.detail-search input:focus-visible,.detail-toolbar select:focus-visible{outline:2px solid #a86543;outline-offset:-2px}.detail-person,.detail-item{min-width:0}.detail-person strong{display:block;font-size:14px;overflow-wrap:anywhere}.detail-person small,.detail-item>small{display:block;font-size:11px;line-height:1.4;color:#8c7b6c;margin-top:3px}.detail-item>span{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:13px;line-height:1.4}.detail-amount,.detail-margin{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.detail-amount strong{font-size:14px}.detail-amount .income{color:#657749}.detail-amount .expense{color:#ad6243}.detail-margin{font-size:13px;color:#77624e}.detail-chevron{text-align:center;color:#a07458;font-size:18px}.mobile-profit{display:none}.compact-review{color:#a36336}
.detail-transaction.expanded{background:#fffdf9}.detail-transaction.expanded .detail-compact-row{background:#f5ede2}.detail-expanded{padding:0 14px 14px}.detail-facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 20px;margin:14px 0}.detail-facts>div{min-width:0}.detail-facts dt{font-size:11px;color:#928171;margin-bottom:4px}.detail-facts dd{margin:0;font-size:13px;font-weight:700;overflow-wrap:anywhere}.detail-note-box{padding-top:10px;border-top:1px solid #eee3d8}.detail-note-box>b{font-size:11px;color:#928171}.detail-note-box p{font-size:13px;line-height:1.6;margin:5px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}.detail-note,.detail-review{font-size:12px;line-height:1.5;color:#82705d}.detail-review{color:#a36336;margin-bottom:0}.full-view .detail-transaction{margin-bottom:10px;border:1px solid #eadfd3;border-radius:12px;overflow:hidden}.full-view .detail-compact-row{background:#f5ede2}.full-view .detail-chevron{visibility:hidden}
@media(max-width:660px){
 .report-detail-dialog{width:calc(100% - 16px);max-height:calc(100dvh - 20px);border-radius:18px}.report-dialog-content{max-height:calc(100dvh - 22px)}
 .detail-heading{padding:12px 13px 8px}.detail-heading h2{font-size:18px}.detail-summary{margin:0 13px 8px;padding:8px 10px}.detail-summary>div{gap:3px 8px}.detail-summary strong{font-size:20px}.detail-summary span{font-size:11px}
 .detail-toolbar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px;padding:0 13px 9px}.detail-search{grid-column:1/-1}.detail-toolbar select{width:100%;max-width:none}.detail-search-status{padding:0 13px 8px}.detail-scroll{padding:0 13px 14px}.detail-columns{display:none}
 .detail-compact-row{grid-template-columns:minmax(0,1fr) auto 14px;grid-template-areas:"person amount chevron" "item amount chevron";column-gap:9px;row-gap:3px;min-height:68px;padding:10px 4px}.detail-person{grid-area:person;display:flex;align-items:baseline;gap:7px;flex-wrap:wrap}.detail-person strong{display:inline;font-size:14px}.detail-person small{display:inline;margin:0;font-size:10px}.detail-item{grid-area:item}.detail-item>span{font-size:12px}.detail-item>small{display:none}.detail-amount{grid-area:amount}.detail-amount strong{font-size:13px}.mobile-profit{display:block;font-size:11px;color:#8b7562;margin-top:5px}.detail-margin{display:none}.detail-chevron{grid-area:chevron;font-size:16px}.detail-facts{grid-template-columns:1fr 1fr;gap:11px 15px}.detail-expanded{padding:0 10px 12px}.detail-transaction.expanded .detail-compact-row{padding-left:8px;padding-right:8px}
}
@media(max-width:360px){.detail-person{gap:2px 6px}.detail-person small{font-size:10px}.detail-amount strong{font-size:12px}.detail-compact-row{column-gap:6px}.detail-view-switch button{min-width:48px}}

.club-filters{display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end;margin-bottom:13px}
.club-filters label{font-size:12px;font-weight:800;color:#8d765f}
.club-filters select{display:block;width:100%;margin-top:6px;padding:11px 12px;border:1px solid #ead5c5;border-radius:13px;background:#fffbf7;color:#514338;font-size:15px;font-weight:800;min-width:0}
.club-copy{border:0;border-radius:13px;background:#b86e4a;color:#fff;padding:12px 14px;font:inherit;font-size:13px;font-weight:900;white-space:nowrap;cursor:pointer}
.club-table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
.club-table{border-collapse:collapse;width:100%;font-size:13px}
.club-table th,.club-table td{border-top:1px solid #f0e7de;padding:9px 8px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.club-table thead th{border-top:0;color:#8d765f;font-size:11px}
.club-table tbody th{text-align:left;font-weight:800;color:#45392f;white-space:normal;min-width:150px}
.club-table .club-total{font-weight:900;color:#a65e3e}
.club-single td{font-weight:900;color:#a65e3e}
@media(max-width:600px){.club-filters{grid-template-columns:1fr 1fr}.club-copy{grid-column:1/-1}}
</style>
