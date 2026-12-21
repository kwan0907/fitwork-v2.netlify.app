import test from 'node:test'
import assert from 'node:assert/strict'
import { matchesSearchTerm, searchClients, searchProducts, searchTransactions } from '../src/globalSearch.js'

const clients = [
  { id: 1, name: '陳小明', phone: '9123 4567', branch: '觀塘' },
  { id: 2, name: 'Lee May', phone: '+852 9876-5432', branch: '中環' },
  { id: 3, name: '王大文', phone: '61234567', branch: '觀塘' }
]

test('phone search ignores spaces, dashes and the 852 country code', () => {
  assert.deepEqual(searchClients(clients, '91234567').rows.map(c => c.id), [1])
  assert.deepEqual(searchClients(clients, '+852 9123').rows.map(c => c.id), [1])
  assert.deepEqual(searchClients(clients, '98765432').rows.map(c => c.id), [2])
})

test('text search stays case-insensitive and matches branch', () => {
  assert.deepEqual(searchClients(clients, 'lee').rows.map(c => c.id), [2])
  assert.deepEqual(searchClients(clients, '觀塘').rows.map(c => c.id), [1, 3])
})

test('short digit queries do not trigger phone matching', () => {
  assert.equal(matchesSearchTerm('912', '9 1 2 3 4 5 6 7'), false)
})

test('empty query previews the first rows; products stay hidden', () => {
  assert.equal(searchClients(clients, '').rows.length, 3)
  assert.deepEqual(searchProducts([{ id: 'A1', name: '奶昔' }], ''), { rows: [], total: 0, truncated: false })
})

test('truncation is reported with the real total', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ id: i, client_name: '陳小明', category: '零售收入', amount: 100 }))
  const result = searchTransactions(many, '陳小明')
  assert.equal(result.rows.length, 8)
  assert.equal(result.total, 12)
  assert.equal(result.truncated, true)
})
