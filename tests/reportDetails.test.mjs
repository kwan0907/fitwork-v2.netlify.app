import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateReport } from '../src/reportMath.js'
import { recordedCost, reportDetailRows, reportDetailTotal, filterReportDetailRows, reportItemSummary } from '../src/reportDetails.js'

const report = calculateReport([
  { id: 'sale', type: 'income', category: '零售收入', amount: 856.5, cost: 603, profit: 253.5, branch: '觀塘', created_at: '2026-12-03T08:00:00+08:00' },
  { id: 'class', type: 'income', category: '運動套票', amount: 880, cost: 399, profit: 481, branch: '觀塘', created_at: '2026-12-03T09:00:00+08:00' },
  { id: 'rent', type: 'expense', category: '觀塘租金', amount: 100, branch: '觀塘', created_at: '2026-12-03' },
  { id: 'stock', type: 'expense', category: '產品採購', amount: 200, branch: '觀塘', created_at: '2026-12-03' },
  { id: 'other-branch', type: 'income', category: '零售收入', amount: 999, profit: 99, branch: '中環', created_at: '2026-12-03' },
  { id: 'old', type: 'income', category: '零售收入', amount: 999, profit: 99, branch: '觀塘', created_at: '2026-11-30' }
], { start: '2026-12-01', end: '2026-12-31' }, '觀塘')

test('summary drilldowns reconcile to the current period and branch without double deducting stock', () => {
  const ids = scope => reportDetailRows(report, { scope }).map(row => row.id).sort()
  assert.deepEqual(ids('income'), ['class', 'sale'])
  assert.deepEqual(ids('gross'), ['class', 'sale'])
  assert.deepEqual(ids('operating'), ['rent'])
  assert.deepEqual(ids('net'), ['class', 'rent', 'sale'])
  assert.equal(reportDetailTotal(report, { scope: 'income' }), 1736.5)
  assert.equal(reportDetailTotal(report, { scope: 'gross' }), 734.5)
  assert.equal(reportDetailTotal(report, { scope: 'operating' }), 100)
  assert.equal(reportDetailTotal(report, { scope: 'net' }), 634.5)
})

test('category details include every matching row even when the ledger has a separate review filter', () => {
  const selection = { scope: 'category', kind: 'income', category: '零售收入' }
  assert.deepEqual(reportDetailRows(report, selection).map(row => row.id), ['sale'])
  assert.equal(reportDetailTotal(report, selection), 856.5)
  assert.deepEqual(reportDetailRows(report, { ...selection, kind: 'expense' }), [])
  assert.deepEqual(reportDetailRows(report, { scope: 'category', kind: 'expense', category: '產品採購' }).map(row => row.id), ['stock'])
  assert.deepEqual(reportDetailRows(report, { scope: 'transaction', id: 'sale' }).map(row => row.id), ['sale'])
})

test('unknown profit and blank costs stay unknown while an explicitly recorded zero stays zero', () => {
  const incomplete = calculateReport([{ id: 'missing', type: 'income', amount: 100, created_at: '2026-12-03' }], { start: '', end: '' })
  assert.equal(reportDetailTotal(incomplete, { scope: 'net' }), null)
  for (const cost of [null, undefined, '', '  ', 'invalid']) assert.equal(recordedCost({ cost }), null)
  assert.equal(recordedCost({ cost: 0 }), 0)
  assert.equal(recordedCost({ cost: '603.00' }), 603)
  assert.deepEqual(reportDetailRows(null, { scope: 'income' }), [])
})

test('compact summaries remove repeated ledger prefixes without changing the full source note', () => {
  const row = { client_name: 'Nicole hui', note: '[交易毛利: $329.25] Nicole hui (營養蛋白素 x1, 佳能蛋白質粉 x1)' }
  assert.equal(reportItemSummary(row), '營養蛋白素 x1, 佳能蛋白質粉 x1')
  assert.ok(row.note.startsWith('[交易毛利:'))
  assert.equal(reportItemSummary({ client_name: 'Ann', note: '[淨利: $12] 【Ann】套票\n續卡' }), '套票 · 續卡')
  assert.equal(reportItemSummary({ product_name: '甲殼纖維素' }), '甲殼纖維素')
  assert.equal(reportItemSummary({ category: '運動套票' }), '運動套票')
})

test('search matches names, products and payees together and does not mutate report rows', () => {
  const rows = [
    { id: 'a', client_name: 'Nicole HUI', note: '甲殼纖維素 x2', staff: 'Cat', created_at: '2026-12-02', amount: 856.5 },
    { id: 'b', client_name: 'Nicole HUI', note: '運動套票', staff: 'Kwan', created_at: '2026-12-03', amount: 880 }
  ]
  assert.deepEqual(filterReportDetailRows(rows, 'nicole 甲殼 cat').map(r => r.id), ['a'])
  assert.deepEqual(filterReportDetailRows(rows, 'ＮＩＣＯＬＥ').map(r => r.id), ['b', 'a'])
  assert.equal(filterReportDetailRows(rows, '不存在').length, 0)
  assert.deepEqual(rows.map(r => r.id), ['a', 'b'])
})

test('amount and margin sorting preserve zero and keep missing values last in both directions', () => {
  const rows = [{ id: 'missing', amount: null, profit: null }, { id: 'zero', amount: 0, profit: 0 },
    { id: 'high', amount: 880, profit: 481 }, { id: 'low', amount: 98, profit: -53.4 }]
  assert.deepEqual(filterReportDetailRows(rows, '', 'amount_desc').map(r => r.id), ['high', 'low', 'zero', 'missing'])
  assert.deepEqual(filterReportDetailRows(rows, '', 'profit_asc').map(r => r.id), ['low', 'zero', 'high', 'missing'])
  assert.deepEqual(filterReportDetailRows(null), [])
})
