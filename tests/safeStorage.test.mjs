import test from 'node:test'
import assert from 'node:assert/strict'
import { readStoredJson, isPlainObject } from '../src/safeStorage.js'

const storageWith = value => ({ getItem: () => value })

test('readStoredJson returns parsed value when valid', () => {
  assert.deepEqual(readStoredJson(storageWith('{"payees":["A"]}'), 'k', { payees: [] }, isPlainObject), { payees: ['A'] })
  assert.deepEqual(readStoredJson(storageWith('["A","B"]'), 'k', [], Array.isArray), ['A', 'B'])
})

test('readStoredJson falls back instead of throwing on corrupted storage', () => {
  assert.deepEqual(readStoredJson(storageWith('{broken'), 'k', { payees: [] }, isPlainObject), { payees: [] })
  assert.deepEqual(readStoredJson(storageWith(null), 'k', [], Array.isArray), [])
  assert.deepEqual(readStoredJson(storageWith('"text"'), 'k', [], Array.isArray), [])
  assert.deepEqual(readStoredJson(null, 'k', { payees: [] }), { payees: [] })
  assert.deepEqual(readStoredJson({ getItem: () => { throw new Error('denied') } }, 'k', []), [])
})
