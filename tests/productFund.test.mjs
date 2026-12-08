import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeProductFund, withProductFundCash, validateFundEntry, unallocatedFundSales, marketingMonthSummary, fundCsv, suggestedSaleCups } from '../src/productFundMath.js'
import { calculateReport } from '../src/reportMath.js'

const config = { branch:'觀塘', start_date:'2026-12-08', opening_reserve:10000, estimated_cost_per_cup:27, points_per_cup:2, refill_cups:200 }
const refill = (id, day, amount, cups = 200, extra = {}) => ({ id,branch:'觀塘',kind:'refill',record_date:day,amount,cups,...extra })
const sale = {id:'sale',type:'income',category:'運動套票',branch:'觀塘',created_at:'2026-12-08T12:00:00+08:00',amount:2640,cost:1316.5,profit:1323.5,note:'售出 35點套票'}

test('refill changes cash exactly once while package margin and source ledger stay intact', () => {
  const transactions = [structuredClone(sale)], before = structuredClone(transactions)
  const merged = withProductFundCash(transactions,[refill('new','2026-12-08',5200)])
  const report = calculateReport(merged,{start:'2026-12-01',end:'2026-12-31'})
  assert.equal(report.cashExpense,5200); assert.equal(report.net,1323.5); assert.equal(report.operatingExpense,0)
  assert.deepEqual(transactions,before)
  const ledger = {id:'purchase',type:'expense',category:'產品採購',branch:'觀塘',amount:5200,created_at:'2026-12-08T12:00:00+08:00'}
  assert.equal(withProductFundCash([ledger],[refill('linked','2026-12-08',5200,200,{linked_transaction_id:'purchase'})]).length,1)
})
test('historical refill does not spend opening reserve and unrecorded opening stays unknown', () => {
  const entries = [refill('old','2026-11-20',5000),refill('new','2026-12-08',5200), {kind:'allocation',branch:'觀塘',record_date:'2026-12-08',amount:472.5}, {kind:'adjustment',branch:'觀塘',record_date:'2026-12-09',amount:-100}]
  const summary = summarizeProductFund(config,entries,'2026-12-10')
  assert.equal(summary.reserve,5172.5);assert.equal(summary.spent,5200)
  assert.equal(summarizeProductFund({...config,opening_reserve:null},entries,'2026-12-10').reserve,null)
})
test('recent refill cost uses cups-weighted actual prices and preserves negative cash balance', () => {
  const entries = [refill('a','2026-12-08',5200),refill('b','2026-12-09',2800,100),refill('c','2026-12-10',5400),refill('future','2026-12-11',10000)]
  const summary = summarizeProductFund(config,entries,'2026-12-10')
  assert.equal(summary.actualCost,26.8);assert.equal(summary.batchCost,5360);assert.equal(summary.reserve,-3400);assert.equal(summary.shortfall,8760)
})
test('customer points and physical cups share one snapshot; backend cups are not physical stock', () => {
  const entries = [{kind:'snapshot',branch:'觀塘',record_date:'2026-12-08',customer_points:35,stock_cups:7.5,backend_cups:1000}]
  const result = summarizeProductFund(config,entries,'2026-12-10')
  assert.equal(result.remainingCost,472.5);assert.equal(result.purchaseCash,270)
  entries.push({kind:'snapshot',branch:'觀塘',record_date:'2026-12-09',backend_cups:999})
  assert.equal(summarizeProductFund(config,entries,'2026-12-10').purchaseCash,null)
})
test('voided and other-branch records do not spend or generate cash rows', () => {
  const entries = [refill('void','2026-12-08',5200,200,{voided_at:'2026-12-09'}),refill('other','2026-12-08',5100,200,{branch:'中環'})]
  assert.equal(summarizeProductFund(config,entries,'2026-12-10').reserve,10000)
  assert.equal(withProductFundCash([],entries).length,1)
})
test('missing usage months are unknown while a recorded zero month is included', () => {
  const entries = [{branch:'觀塘',kind:'usage',record_date:'2026-11-30',period_month:'2026-11-01',cups:0}, {branch:'觀塘',kind:'usage',record_date:'2026-10-31',period_month:'2026-10-01',cups:400}]
  const summary = summarizeProductFund(config,entries,'2026-12-10')
  assert.equal(summary.monthlyCups,200);assert.equal(summary.usageMonths,2)
  assert.equal(summarizeProductFund(config,[],'2026-12-10').monthlyCups,null)
})
test('allocations require review, do not guess ambiguous packages, and keep original margins', () => {
  const transactions = [sale,{...sale,id:'other',note:'售出 特別套票'},{...sale,id:'old',created_at:'2026-12-07T23:59:00+08:00'}]
  const pending = unallocatedFundSales(transactions,[],config,'2026-12-10')
  assert.equal(pending.length,2);assert.equal(pending[0].suggestedCups,17.5);assert.equal(pending[1].suggestedCups,null)
  assert.equal(unallocatedFundSales(transactions,[{kind:'allocation',linked_transaction_id:'sale'}],config,'2026-12-10').length,1)
  assert.equal(withProductFundCash(transactions,[{kind:'allocation',branch:'觀塘',amount:472.5}]).length,3)
})
test('marketing monthly estimates are compared with ledger, never added as another expense', () => {
  const transactions = [{...sale,id:'ad',type:'expense',category:'廣告費用',amount:2500}]
  const entries = [{kind:'marketing',branch:'觀塘',record_date:'2026-12-08',period_month:'2026-12-01',amount:2800,inquiries:35}]
  const summary = marketingMonthSummary(transactions,entries,'2026-12','觀塘')
  assert.equal(summary.costPerInquiry,80);assert.equal(summary.ledgerAmount,2500)
  assert.equal(withProductFundCash(transactions,entries).length,1)
  assert.equal(marketingMonthSummary([], [{...entries[0],inquiries:0}],'2026-12','觀塘').costPerInquiry,null)
})
test('entry validation rejects invalid dates, incomplete metrics, future months and negative cups', () => {
  const today='2026-12-10'
  for (const row of [refill('bad','2026-02-30',200),refill('bad','2026-12-11',200),refill('bad','2026-12-08',200,-1),{kind:'snapshot',branch:'觀塘',record_date:'2026-12-08'}, {kind:'usage',branch:'觀塘',record_date:'2026-12-08',period_month:'2026-12-01',cups:20}, {kind:'marketing',branch:'觀塘',record_date:'2026-12-08',period_month:'2026-12-01',amount:20,inquiries:1.5}]) assert.throws(()=>validateFundEntry(row,today))
  assert.doesNotThrow(()=>validateFundEntry({kind:'usage',branch:'觀塘',record_date:'2026-11-30',period_month:'2026-11-01',cups:0},today))
})
test('CSV keeps voided history and escapes spreadsheet formulas and quotes', () => {
  const csv=fundCsv([{kind:'refill',record_date:'2026-12-08',branch:'觀塘',note:'=SUM(1,2) "test"',voided_at:'2026-12-09',void_reason:'填錯'}])
  assert.match(csv,/已作廢/);assert.match(csv,/'=SUM/);assert.match(csv,/""test""/)
})
test('CSV exports signed money as numbers while protecting formula-looking text notes', () => {
  const csv=fundCsv([{kind:'adjustment',record_date:'2026-12-08',branch:'觀塘',amount:'-100.50',note:'-SUM(A1:A2)'}])
  assert.match(csv,/,"-100\.5",/)
  assert.doesNotMatch(csv,/,"'-100/)
  assert.match(csv,/'-SUM/)
})
test('package suggestions require an exact sold label and do not treat larger or bonus packages as standard tickets',()=>{
  for(const note of ['售出 135點套票','售出 運動10點送5點','其他項目備註：35點套票']) assert.equal(suggestedSaleCups({...sale,note}),null)
  for(const note of ['[批量匯入] 售出 35點套票 (新客)','售出 35點套票（試堂開卡）','售出 運動30點送5點']) assert.equal(suggestedSaleCups({...sale,note}),17.5)
})
