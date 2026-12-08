import test from 'node:test'
import assert from 'node:assert/strict'
import { classifyPurchaseRefunds, purchaseSourceNumber, purchaseRefundBlocked } from '../src/purchaseImportRefunds.js'

const sale = (id, amount, date = '2026-11-19', extra = {}) => ({ id, rowNumber: id, date,
  name: 'Customer A', phone: '56608303', branch: '觀塘', rawBranch: 'FitZion Base觀塘',
  sourceItemCode: '0598', rawItem: '自用卡10杯', sourceAmount: amount, sourceAccount: amount < 0 ? '銷售退回' : '一般銷售', ...extra })

test('the two positive and two negative self-use entries are paired one-to-one across dates', () => {
  const input = [sale(8, 65), sale(9, 65), sale(10, -65, '2026-11-20'), sale(11, -65, '2026-11-20')]
  const rows = classifyPurchaseRefunds(input)
  assert.equal(rows.filter(r => r.refundStatus === 'cancelled').length, 4)
  assert.ok(rows.every(purchaseRefundBlocked))
  assert.equal(new Set(rows.map(r => r.refundPartnerRowNumber)).size, 4)
  assert.equal(input[0].refundStatus, undefined)
})

test('a refund removes the nearest matching purchase while a separate earlier purchase remains', () => {
  const rows = classifyPurchaseRefunds([sale(5, 844, '2026-11-12'), sale(12, 844, '2026-11-21'), sale(13, -844, '2026-11-21')])
  assert.equal(rows[0].refundStatus, 'none')
  assert.equal(rows[1].refundPartnerRowNumber, 13)
  assert.equal(rows[2].refundPartnerRowNumber, 12)
})

test('same-day timestamps reconcile descending Excel exports and do not cancel a later new purchase', () => {
  const rows = classifyPurchaseRefunds([
    sale(2, 844, '2026-11-21', { sourceDateTime: '2026/11/21 下午 02:00:00' }),
    sale(3, -844, '2026-11-21', { sourceDateTime: '2026/11/21 下午 01:03:36' }),
    sale(4, 844, '2026-11-21', { sourceDateTime: '2026/11/21 下午 12:58:36' })
  ])
  assert.equal(rows[0].refundStatus, 'none')
  assert.equal(rows[1].refundPartnerRowNumber, 4)
})

test('customer, source item and branch must agree; ordinary zero-price items remain importable', () => {
  for (const change of [{ phone: '12345678' }, { sourceItemCode: '0597' }, { rawBranch: '中環' }]) {
    const rows = classifyPurchaseRefunds([sale(1, 65), sale(2, -65, '2026-11-20', change)])
    assert.equal(rows[0].refundStatus, 'none')
    assert.equal(rows[1].refundStatus, 'unmatched-refund')
    assert.equal(purchaseRefundBlocked(rows[1]), true)
  }
  assert.equal(purchaseRefundBlocked(classifyPurchaseRefunds([sale(1, 0)])[0]), false)
})

test('partial refunds, missing amounts, name-only matches and unequal quantities cannot become new purchases', () => {
  for (const [positive, negative] of [
    [sale(1, 844), sale(2, -400)],
    [sale(1, 844), sale(2, null, '2026-11-20', { sourceAccount: '銷售退回' })],
    [sale(1, 844, '2026-11-19', { phone: '' }), sale(2, -844, '2026-11-20', { phone: '' })],
    [sale(1, 844, '2026-11-19', { sourceQuantity: 2 }), sale(2, -844, '2026-11-20', { sourceQuantity: -1 })]
  ]) {
    const rows = classifyPurchaseRefunds([positive, negative])
    assert.equal(rows[0].refundStatus, 'refund-review')
    assert.equal(rows[1].refundStatus, 'unmatched-refund')
    assert.ok(rows.every(purchaseRefundBlocked))
  }
})

test('refund account labels with unsigned amounts are still refunds, and absent numeric columns preserve normal sales', () => {
  const rows = classifyPurchaseRefunds([sale(1, 65), sale(2, 65, '2026-11-20', { sourceAccount: '銷售退回' })])
  assert.ok(rows.every(r => r.refundStatus === 'cancelled'))
  assert.equal(classifyPurchaseRefunds([sale(1, null)])[0].refundStatus, 'none')
  for (const [raw, expected] of [['HK$ 1,234.50', 1234.5], ['−844', -844], ['(65)', -65], ['-$65', -65], ['$ (65)', -65], ['(HK$65)', -65], ['+65', 65], ['', null], ['—', null]]) {
    assert.equal(purchaseSourceNumber(raw), expected)
  }
})
