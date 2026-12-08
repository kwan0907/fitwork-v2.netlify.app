<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useMainStore } from '../stores/mainStore'
import { useProductFundStore } from '../stores/productFundStore'
import { hkDay } from '../reportMath'
import { FUND_BRANCHES, FUND_LABELS, activeFundEntries, fundCsv, marketingMonthSummary, optionalNumber, roundFund, summarizeProductFund, unallocatedFundSales, validFundDay } from '../productFundMath'
import '../styles/product-fund.css'

const main = useMainStore(), fund = useProductFundStore()
const today = hkDay(new Date()), branch = ref('觀塘'), tab = ref('fund'), month = ref(today.slice(0, 7))
const dialog = ref(null), dialogKind = ref(''), form = ref({}), busy = ref(false), message = ref(''), formError = ref('')
const query = ref(''), showVoided = ref(false), recordLimit = ref(30), duplicateConfirmed = ref(false)
const settings = computed(() => fund.settings.find(row => row.branch === branch.value))
const summary = computed(() => summarizeProductFund(settings.value || { branch: branch.value }, fund.entries, today))
const marketing = computed(() => marketingMonthSummary(main.transactions, fund.entries, month.value, branch.value))
const formMarketing = computed(() => marketingMonthSummary(main.transactions, fund.entries, form.value.period_month, branch.value))
const pendingSales = computed(() => unallocatedFundSales(main.transactions, fund.entries, settings.value, today))
const branchRows = computed(() => fund.entries.filter(row => row.branch === branch.value))
const rows = computed(() => branchRows.value.filter(row => (showVoided.value || !row.voided_at) && (tab.value === 'marketing' ? row.kind === 'marketing' : row.kind !== 'marketing') &&
  (!month.value || (row.period_month || row.record_date).startsWith(month.value)) && (!query.value || `${FUND_LABELS[row.kind]} ${row.note} ${row.record_date}`.toLowerCase().includes(query.value.toLowerCase())))
  .sort((a,b) => b.record_date.localeCompare(a.record_date) || String(b.created_at).localeCompare(String(a.created_at))))
const money = value => value === null || value === undefined ? '未填' : new Intl.NumberFormat('zh-HK', { style: 'currency', currency: 'HKD', minimumFractionDigits: 2 }).format(value)
const number = value => value === null || value === undefined ? '未填' : Number(value).toLocaleString('zh-HK', { maximumFractionDigits: 2 })
const ledgerReady = computed(() => !main.hasMoreTxn && !main.isFetchingMore && !main.isSyncing && !main.transactionsLoadError)
const existingPurchases = computed(() => {
  const linked = new Set(activeFundEntries(fund.entries).map(row => row.linked_transaction_id).filter(Boolean))
  return main.transactions.filter(row => row.type === 'expense' && row.category === '產品採購' && row.branch === branch.value && !linked.has(row.id)).sort((a,b) => String(b.created_at).localeCompare(String(a.created_at)))
})
const duplicateCandidates = computed(() => dialogKind.value === 'refill' && !form.value.linked_transaction_id ? [
  ...existingPurchases.value.filter(row => hkDay(row.created_at) === form.value.record_date && Number(row.amount) === Number(form.value.amount)),
  ...activeFundEntries(branchRows.value).filter(row => row.kind === 'refill' && row.record_date === form.value.record_date && Number(row.amount) === Number(form.value.amount))
] : [])
const monthlyFill = computed(() => activeFundEntries(branchRows.value).filter(row => row.kind === 'refill' && (!month.value || row.record_date.startsWith(month.value))).reduce((a,row) => ({ amount: a.amount + Number(row.amount), cups: a.cups + Number(row.cups), count: a.count + 1 }), {amount:0,cups:0,count:0}))

function navigatePending() {
  const quick = main.pendingQuickEntry
  if (quick?.kind === 'marketing-months') { tab.value = 'marketing'; main.pendingQuickEntry = null }
  if (quick?.kind === 'product-fund') { tab.value = 'fund'; main.pendingQuickEntry = null }
}
onMounted(async () => { navigatePending(); await Promise.all([fund.load(true), main.loadAllTransactions()]) })
watch(() => main.pendingQuickEntry, navigatePending)
watch([branch, tab, month, query, showVoided], () => { recordLimit.value = 30; message.value = '' })
watch(tab, value => { if (value==='marketing' && !month.value) month.value = today.slice(0,7) })
watch(() => [form.value.amount, form.value.record_date, form.value.linked_transaction_id], () => { duplicateConfirmed.value = false })
async function refresh() { await Promise.all([fund.load(true), main.syncAll().then(() => main.loadAllTransactions())]) }
function closeDialog() { if (!busy.value) dialog.value?.close() }
function openForm(kind, transaction = null) {
  dialogKind.value = kind; formError.value = ''; duplicateConfirmed.value = false
  if (kind === 'settings') {
    form.value = { start_date: settings.value?.start_date || today, opening_reserve: settings.value?.opening_reserve ?? '', points_per_cup: settings.value?.points_per_cup ?? 2,
      estimated_cost_per_cup: settings.value?.estimated_cost_per_cup ?? 27, refill_cups: settings.value?.refill_cups ?? 200 }
  } else {
    form.value = { id: crypto.randomUUID(), record_date: today, amount: '', cups: kind === 'refill' ? settings.value?.refill_cups || 200 : '', vp: '', customer_points: '', stock_cups: '', backend_cups: '', note: '', inquiries: '', period_month: month.value || today.slice(0,7), linked_transaction_id: '' }
    if (kind === 'usage') {
      const prev = new Date(`${today.slice(0,7)}-01T00:00:00Z`); prev.setUTCDate(0)
      form.value.period_month = month.value && month.value < today.slice(0,7) ? month.value : prev.toISOString().slice(0,7)
    }
    if (kind === 'allocation' && transaction) {
      form.value.linked_transaction_id = transaction.id; form.value.record_date = hkDay(transaction.created_at)
      form.value.cups = transaction.suggestedCups ?? ''; form.value.amount = transaction.suggestedCups === null ? '' : roundFund(transaction.suggestedCups * Number(settings.value?.estimated_cost_per_cup || 27))
      form.value.note = `產品預留 · ${transaction.note || '套票收入'}`
    }
    updatePeriodDate()
  }
  dialog.value?.showModal()
}
function updatePeriodDate() {
  if (!['usage','marketing'].includes(dialogKind.value) || !/^\d{4}-\d{2}$/.test(form.value.period_month)) return
  const end = new Date(`${form.value.period_month}-01T00:00:00Z`); end.setUTCMonth(end.getUTCMonth()+1,0)
  form.value.record_date = end.toISOString().slice(0,10) > today ? today : end.toISOString().slice(0,10)
}
function selectPurchase() {
  const row = existingPurchases.value.find(row => row.id === form.value.linked_transaction_id)
  if (row) { form.value.record_date = hkDay(row.created_at); form.value.amount = row.amount }
}
function recalcAllocation() { form.value.amount = form.value.cups === '' ? '' : roundFund(Number(form.value.cups) * Number(settings.value?.estimated_cost_per_cup || 27)) }
async function save() {
  if (busy.value) return
  busy.value = true; formError.value = ''
  try {
    if (dialogKind.value === 'settings') {
      const f = form.value
      if (!validFundDay(f.start_date) || f.start_date > today) throw new Error('請選擇有效起始日期。')
      if (['points_per_cup','estimated_cost_per_cup','refill_cups'].some(key => !Number.isFinite(Number(f[key])) || Number(f[key]) <= 0)) throw new Error('格數換算、每杯成本及補貨杯數需要大於零。')
      if (optionalNumber(f.opening_reserve) !== null && !Number.isFinite(Number(f.opening_reserve))) throw new Error('預留金額無效。')
      await fund.saveSettings({ ...f, branch: branch.value, opening_reserve: optionalNumber(f.opening_reserve) })
      message.value = '起始設定已儲存。舊交易、售價及利潤全部保留。'
    } else if (dialogKind.value === 'void') {
      await fund.voidEntry(form.value.row, form.value.note)
      message.value = '已作廢；原紀錄及原因仍然保留。'
    } else {
      if (dialogKind.value === 'refill' && !ledgerReady.value) throw new Error('原有交易未讀齊，請等候或重新讀取後再核對，避免重複買貨。')
      if (duplicateCandidates.value.length && !duplicateConfirmed.value) throw new Error('有相同日期及金額紀錄，請先連結原支出或確認係另一批。')
      const f = form.value, kind = dialogKind.value
      const row = { id: f.id, kind, branch: branch.value, record_date: f.record_date, note: f.note.trim() }
      if (['refill','allocation','adjustment','marketing'].includes(kind)) row.amount = optionalNumber(f.amount)
      if (['refill','usage','allocation'].includes(kind)) row.cups = optionalNumber(f.cups)
      if (kind === 'refill') row.vp = optionalNumber(f.vp)
      if (['refill','allocation'].includes(kind)) row.linked_transaction_id = f.linked_transaction_id || null
      if (kind === 'snapshot') for (const key of ['customer_points','stock_cups','backend_cups']) row[key] = optionalNumber(f[key])
      if (['usage','marketing'].includes(kind)) row.period_month = `${f.period_month}-01`
      if (['usage','marketing'].includes(kind) && activeFundEntries(branchRows.value).some(existing => existing.kind === kind && existing.period_month === row.period_month)) {
        throw new Error(`${f.period_month} 已經有一筆${FUND_LABELS[kind]}；請先核對原紀錄。如需更正，先作廢再重填。`)
      }
      if (kind === 'marketing') row.inquiries = optionalNumber(f.inquiries)
      await fund.addEntry(row)
      message.value = kind === 'marketing' ? '每月宣傳概算已儲存，未另外扣減利潤。' : '已儲存。補貨只計現金支出，套票利潤唔會再扣。'
    }
    dialog.value?.close()
  } catch (err) { formError.value = err.message || '儲存失敗，請重試。' }
  finally { busy.value = false }
}
function openVoid(row) { dialogKind.value = 'void'; form.value = { row, note: '' }; formError.value = ''; dialog.value?.showModal() }
function exportRecords() {
  const url = URL.createObjectURL(new Blob([fundCsv(branchRows.value)], { type:'text/csv;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = `BZ-資金宣傳紀錄-${branch.value}-${today}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function openActualAdExpense() {
  main.pendingQuickEntry = { kind: 'transaction', type: 'expense', category: '廣告費用', branch: branch.value }
  main.view = 'accounting'
}
const dialogTitle = computed(() => dialogKind.value === 'settings' ? '起始金額與估算設定' : dialogKind.value === 'void' ? '作廢紀錄，保留原文' : `新增${FUND_LABELS[dialogKind.value] || '紀錄'}`)
</script>

<template>
  <main class="pf-page">
    <header class="pf-header">
      <div><p class="pf-eyebrow">BZ · CASH & PLANNING</p><h1>資金與宣傳</h1><p>買貨有紀錄，預留有依據。</p></div>
      <div class="pf-header-actions"><label>分店<select v-model="branch"><option v-for="item in FUND_BRANCHES" :key="item">{{ item }}</option></select></label><label>月份<input v-model="month" type="month" :max="today.slice(0,7)"></label><button type="button" :disabled="fund.loading" @click="refresh">{{ fund.loading ? '讀取中…' : '重新讀取' }}</button></div>
    </header>
    <nav class="pf-tabs" aria-label="資金與宣傳分類"><button type="button" :class="{active:tab==='fund'}" @click="tab='fund'">產品資金與補貨</button><button type="button" :class="{active:tab==='marketing'}" @click="tab='marketing'">每月宣傳費與查詢</button></nav>
    <p v-if="message" class="pf-notice success" role="status">{{ message }}</p>
    <div v-if="fund.error" class="pf-notice warning" role="alert">{{ fund.error }} <button type="button" @click="refresh">重試</button></div>
    <p v-if="!ledgerReady" class="pf-notice">{{ main.transactionsLoadError || '原有交易載入中；核對完成前暫停新增補貨。' }}</p>
    <template v-if="fund.loaded">
      <template v-if="tab==='fund'">
        <section v-if="!settings" class="pf-setup pf-card"><span class="pf-symbol">◔</span><div><h2>由一個清楚嘅起點開始</h2><p>填起始預留金額，再補錄買貨。起始日前嘅買貨只供查閱，唔會再扣起始餘額。</p></div><button type="button" class="pf-primary" @click="openForm('settings')">設定起點</button></section>
        <section class="pf-summary">
          <article class="pf-reserve"><span>產品預留資金{{ pendingSales.length || !ledgerReady ? '（暫算）' : '' }}</span><strong>{{ money(summary.reserve) }}</strong><p>{{ settings ? `起始日 ${settings.start_date} · 只係已記錄預留，唔代表銀行餘額` : '設定起點後顯示；未填唔當零' }}</p><p v-if="pendingSales.length">尚有 {{ pendingSales.length }} 筆套票產品預留未確認，請喺下方核對。</p><button type="button" @click="openForm('settings')">{{ settings ? '查看／修改起始設定' : '設定起點' }} ›</button></article>
          <article class="pf-card"><span>下次 {{ number(settings?.refill_cups || 200) }} 杯預計補貨費</span><strong>{{ money(summary.batchCost) }}</strong><p>{{ summary.actualCost===null ? '暫用設定嘅每杯預估成本' : '按最近 3 批以內嘅總金額 ÷ 總杯數' }}</p><small>每杯 {{ money(summary.estimateCost) }} · {{ summary.shortfall===null ? '預留餘額待填' : summary.shortfall>0 ? `預留仲差 ${money(summary.shortfall)}` : '已記錄預留足夠一批' }}</small></article>
        </section>
        <div class="pf-actions"><button type="button" class="pf-primary" :disabled="!ledgerReady" @click="openForm('refill')">＋ 記錄補貨</button><button type="button" @click="openForm('snapshot')">記低格數／杯數</button><button type="button" @click="openForm('usage')">記錄每月用杯</button><button type="button" :disabled="!settings" @click="openForm('adjustment')">調整預留資金</button></div>
        <section class="pf-card pf-projection"><div class="pf-section-title"><div><p class="pf-eyebrow">PRODUCTS TO RESERVE</p><h2>未用堂數，仲需要幾多產品？</h2></div><span>{{ summary.snapshot ? `快照：${summary.snapshot.record_date}` : '等你填第一個快照' }}</span></div>
          <div class="pf-mini-grid"><div><span>客人未用有效格數</span><b>{{ number(summary.snapshot?.customer_points) }}</b></div><div><span>鋪頭現貨可供杯數</span><b>{{ number(summary.snapshot?.stock_cups) }}</b></div><div><span>後台可用杯數</span><b>{{ number(summary.snapshot?.backend_cups) }}</b></div></div>
          <div class="pf-estimates"><p>全部未用格數預計產品成本 <b>{{ money(summary.remainingCost) }}</b></p><p>扣除同日現貨後，預計尚需補貨 <b>{{ money(summary.purchaseCash) }}</b></p></div>
          <small>按快照當日估算，唔係即時餘額。{{ settings?.points_per_cup || 2 }} 格換算 1 杯，可喺設定修改。後台杯數獨立記錄，唔會當成實物存貨扣減。</small>
          <p v-if="summary.snapshot && today!==summary.snapshot.record_date" class="pf-inline-warning">快照之後可能已有上堂／補貨；要睇最新需要，請再記一次格數及現貨。</p>
        </section>
        <section class="pf-two-col"><article class="pf-card"><p class="pf-eyebrow">RESERVE MOVEMENTS</p><h2>預留資金點樣計？</h2><dl><div><dt>起始金額</dt><dd>{{ money(settings?.opening_reserve) }}</dd></div><div><dt>＋ 已確認套票產品預留</dt><dd>{{ money(summary.allocated) }}</dd></div><div><dt>＋／− 手動調整</dt><dd>{{ money(summary.adjustments) }}</dd></div><div><dt>− 起始日起實際補貨</dt><dd>{{ money(summary.spent) }}</dd></div></dl><small>公司結算款另計；呢度只追蹤產品補貨資金。</small></article>
          <article class="pf-card"><p class="pf-eyebrow">CUP USAGE</p><h2>補貨節奏</h2><strong class="pf-stat">{{ number(summary.monthlyCups) }} <small>杯／月</small></strong><p>{{ summary.usageMonths ? `最近 3 個完整月份中，已記錄 ${summary.usageMonths} 個月嘅平均用量` : '記錄已完結月份嘅用杯總數後顯示；未記月份唔當零。' }}</p><p v-if="summary.monthlyCups>0">一批 {{ number(settings?.refill_cups || 200) }} 杯約可供 {{ number((settings?.refill_cups || 200)/summary.monthlyCups) }} 個月，實際按後台杯數決定。</p></article></section>
        <details v-if="settings" class="pf-card pf-sales"><summary>套票產品預留待確認 <b>{{ pendingSales.length }} 筆</b></summary><p>只列起始日起嘅套票收入。先核對今次需要預留嘅產品成本，唔會自動改舊交易或猜其他套票。</p><p v-if="!pendingSales.length">暫時冇待確認套票。</p><div v-for="sale in pendingSales.slice(0,30)" :key="sale.id" class="pf-sale-row"><div><b>{{ sale.client_name || '未填客戶' }}</b><small>{{ hkDay(sale.created_at) }} · {{ sale.note }}</small></div><button type="button" :disabled="!ledgerReady" @click="openForm('allocation',sale)">{{ sale.suggestedCups===null ? '填產品預留' : `核對 ${sale.suggestedCups} 杯` }}</button></div><p v-if="pendingSales.length>30">先處理以上 30 筆，完成後會繼續顯示其餘紀錄。</p></details>
      </template>
      <template v-else>
        <section class="pf-marketing-intro"><div><p class="pf-eyebrow">MONTHLY MARKETING</p><h2>每個查詢，大約花咗幾多？</h2><p>每月填一次宣傳費同查詢人數，粗略記錄都可以。</p></div><button type="button" class="pf-primary" @click="openForm('marketing')">＋ 記錄每月宣傳</button></section>
        <section class="pf-three-col"><article class="pf-card"><span>每月宣傳費概算</span><strong>{{ money(marketing.amount) }}</strong><small>{{ month || '請選擇月份' }}</small></article><article class="pf-card"><span>查詢人數</span><strong>{{ number(marketing.inquiries) }}</strong><small>以你填寫嘅約數為準</small></article><article class="pf-card"><span>平均每個查詢成本</span><strong>{{ money(marketing.costPerInquiry) }}</strong><small>{{ marketing.inquiries===0 ? '零查詢時唔計平均成本' : '宣傳費 ÷ 查詢人數' }}</small></article></section>
        <section class="pf-card pf-ad-reconcile"><h2>同流水帳分開核對</h2><p>同月份流水帳已有 <b>{{ marketing.ledgerCount }} 筆廣告費用，共 {{ money(marketing.ledgerAmount) }}</b>。</p><p>呢度嘅月度概算只用嚟分析成效，唔會再扣利潤。實際廣告付款請喺流水帳記一次。</p><button type="button" @click="openActualAdExpense">去記錄實際廣告支出 ›</button><small v-if="marketing.saved && marketing.ledgerAmount!==marketing.amount">概算同已入帳金額有差距，方便月底核對；系統唔會自動覆寫任何帳目。</small></section>
      </template>

      <section class="pf-card pf-records"><div class="pf-section-title"><h2>{{ tab==='marketing' ? '每月宣傳紀錄' : '資金與杯數紀錄' }}</h2><button type="button" @click="exportRecords">匯出全部 CSV</button></div><div class="pf-record-filters"><span>{{ month || '全部月份' }}</span><button v-if="tab==='fund'" type="button" @click="month=''">全部月份</button><label class="pf-search">搜尋<input v-model="query" type="search" placeholder="日期、種類或備註"></label><label class="pf-checkbox"><input v-model="showVoided" type="checkbox">顯示已作廢</label></div>
        <p v-if="tab==='fund'" class="pf-period-total">{{ month || '全部月份' }} 補貨 {{ monthlyFill.count }} 批 · {{ number(monthlyFill.cups) }} 杯 · {{ money(monthlyFill.amount) }}</p>
        <p v-if="!rows.length" class="pf-empty">呢個範圍未有紀錄。舊紀錄唔會自動搬入或更改。</p>
        <div v-for="row in rows.slice(0,recordLimit)" :key="row.id" class="pf-record" :class="{voided:row.voided_at}"><div><span class="pf-kind">{{ FUND_LABELS[row.kind] }}</span><small>{{ row.record_date }}<template v-if="row.period_month"> · {{ row.period_month.slice(0,7) }}</template></small><p v-if="row.note">{{ row.note }}</p><small v-if="row.linked_transaction_id">已連結原交易，現金唔重複計</small><small v-if="row.kind==='refill'">{{ number(row.cups) }} 杯 · 每杯 {{ money(Number(row.amount)/Number(row.cups)) }}<template v-if="row.vp!=null"> · {{ number(row.vp) }} VP</template></small><small v-if="row.kind==='snapshot'">客人 {{ number(row.customer_points) }} 格 · 現貨 {{ number(row.stock_cups) }} 杯 · 後台 {{ number(row.backend_cups) }} 杯</small><small v-if="row.kind==='marketing'">{{ number(row.inquiries) }} 個查詢 · 概算，未另入帳</small><small v-if="row.voided_at">已作廢：{{ row.void_reason }}</small></div><div class="pf-record-end"><b v-if="row.amount!=null">{{ money(row.amount) }}</b><b v-else-if="row.kind==='usage'">{{ number(row.cups) }} 杯</b><button v-if="!row.voided_at" type="button" @click="openVoid(row)">作廢／更正</button></div></div><button v-if="rows.length>recordLimit" type="button" class="pf-more" @click="recordLimit+=30">再顯示 30 筆</button>
      </section>
      <p class="pf-footer-note">所有金額以 HK$ 記錄。產品預留及宣傳概算供管理參考；現有客戶、庫存、交易同套票利潤原樣保留。</p>
    </template>
    <p v-else-if="fund.loading" class="pf-empty" role="status">正在讀取資金紀錄…</p>

    <dialog ref="dialog" class="pf-dialog" @cancel="busy && $event.preventDefault()" @click="($event.target===dialog) && closeDialog()"><form @submit.prevent="save"><header><h2>{{ dialogTitle }}</h2><button type="button" :disabled="busy" aria-label="關閉" @click="closeDialog">✕</button></header>
      <div class="pf-dialog-body">
        <template v-if="dialogKind==='settings'"><p class="pf-notice">起始金額指起始日開始前已留起嘅產品資金。起始日起嘅補貨會扣減；更改起點只影響呢個資金估算。</p><label>起始日期<input v-model="form.start_date" type="date" :max="today" required></label><label>起始產品預留金額<input v-model="form.opening_reserve" type="number" step="0.01" placeholder="未確定可留空；唔會當零"></label><div class="pf-form-grid"><label>幾多格換算 1 杯？<input v-model="form.points_per_cup" type="number" min="0.0001" step="0.0001" required></label><label>每杯預估產品成本<input v-model="form.estimated_cost_per_cup" type="number" min="0.01" step="0.01" required></label></div><label>每批通常補幾多杯？<input v-model="form.refill_cups" type="number" min="0.01" step="0.01" required></label></template>
        <template v-else-if="dialogKind==='void'"><p>原紀錄會保留，之後可重新新增正確資料；連結嘅舊交易唔會被刪除。</p><label>作廢原因<textarea v-model="form.note" required placeholder="例如：杯數填錯，改為 200 杯"></textarea></label></template>
        <template v-else>
          <p v-if="dialogKind==='refill'" class="pf-notice">只記錄今次付出嘅產品款及實際可供杯數，唔會自動改鋪頭庫存或套票利潤。</p>
          <label v-if="dialogKind==='refill'">之前已喺流水帳記過呢筆買貨？<select v-model="form.linked_transaction_id" @change="selectPurchase"><option value="">未記過，新增一筆補貨現金</option><option v-for="row in existingPurchases" :key="row.id" :value="row.id">{{ hkDay(row.created_at) }} · {{ money(row.amount) }} · {{ row.note || '產品採購' }}</option></select></label>
          <label v-if="['usage','marketing'].includes(dialogKind)">統計月份<input v-model="form.period_month" type="month" :max="dialogKind==='marketing' ? today.slice(0,7) : undefined" required @change="updatePeriodDate"></label>
          <label v-else>實際日期<input v-model="form.record_date" type="date" :max="today" :readonly="Boolean(form.linked_transaction_id)" required></label>
          <template v-if="dialogKind==='snapshot'"><p class="pf-notice">三個數分開填，唔清楚可以留空。要估計尚需補貨，請同時填客人格數及鋪頭現貨。</p><label>客人尚未用嘅有效格數<input v-model="form.customer_points" type="number" min="0" step="0.01" placeholder="客人仲可以使用嘅格數總和"></label><label>鋪頭現有產品大約可供幾多杯<input v-model="form.stock_cups" type="number" min="0" step="0.01" placeholder="實物產品可支持杯數"></label><label>後台顯示可用杯數<input v-model="form.backend_cups" type="number" min="0" step="0.01" placeholder="後台杯數，唔等於實物存貨"></label></template>
          <label v-if="['refill','usage','allocation'].includes(dialogKind)">{{ dialogKind==='usage' ? '全月實際用咗幾多杯？' : dialogKind==='allocation' ? '今次套票預留幾多杯產品？' : '今批可供杯數' }}<input v-model="form.cups" type="number" :min="dialogKind==='usage' ? 0 : 0.01" step="0.01" :required="dialogKind!=='allocation'" @input="dialogKind==='allocation' && recalcAllocation()"></label>
          <label v-if="['refill','allocation','adjustment','marketing'].includes(dialogKind)">{{ dialogKind==='adjustment' ? '調整金額（增加填正數，提走填負數）' : dialogKind==='allocation' ? '今次撥入產品預留金額' : dialogKind==='marketing' ? '全月宣傳費概算' : '今批實付產品金額' }}<input v-model="form.amount" type="number" step="0.01" :min="dialogKind==='adjustment' ? undefined : 0" :readonly="dialogKind==='refill' && Boolean(form.linked_transaction_id)" required></label>
          <label v-if="dialogKind==='refill'">VP 分數（選填）<input v-model="form.vp" type="number" min="0" step="0.0001"></label>
          <template v-if="dialogKind==='marketing'"><label>全月大約有幾多個查詢？<input v-model="form.inquiries" type="number" min="0" step="1" required></label><p class="pf-notice">{{ form.period_month }} 流水帳參考：{{ formMarketing.ledgerCount }} 筆，共 {{ money(formMarketing.ledgerAmount) }}。概算由你核對後填入，唔會自動帶入其他月份嘅金額。</p><p v-if="formMarketing.saved" class="pf-notice warning">呢個月份已記錄概算：{{ money(formMarketing.amount) }}、{{ number(formMarketing.inquiries) }} 個查詢。如需更正，先作廢原紀錄再重填。</p><p class="pf-notice">月度概算只記成效，唔會自動新增廣告支出或再扣利潤。同一月份每間分店只保留一筆有效概算；更正時先作廢原紀錄。</p></template>
          <p v-if="dialogKind==='allocation'" class="pf-notice">只撥入產品預留，唔係額外支出，亦唔會改原套票成本。建議杯數請先核對。</p>
          <label>備註{{ dialogKind==='adjustment' ? '／原因（必填）' : '（選填）' }}<textarea v-model="form.note" :required="dialogKind==='adjustment'" placeholder="產品、單據、平台或其他說明"></textarea></label>
          <div v-if="duplicateCandidates.length" class="pf-notice warning"><b>有 {{ duplicateCandidates.length }} 筆相同日期及金額紀錄。</b><p>同一筆請選原有產品採購連結，避免重複計現金。</p><label class="pf-checkbox"><input v-model="duplicateConfirmed" type="checkbox">已核對，今次係另一批獨立補貨</label></div>
        </template>
        <p v-if="formError" class="pf-notice warning" role="alert">{{ formError }}</p>
      </div><footer><button type="button" :disabled="busy" @click="closeDialog">取消</button><button type="submit" class="pf-primary" :disabled="busy">{{ busy ? '儲存中…' : dialogKind==='void' ? '確認作廢，保留紀錄' : '儲存紀錄' }}</button></footer>
    </form></dialog>
  </main>
</template>
