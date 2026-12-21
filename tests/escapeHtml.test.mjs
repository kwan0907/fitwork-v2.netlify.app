import test from 'node:test'
import assert from 'node:assert/strict'
import { escapeHtml } from '../src/escapeHtml.js'

test('escapeHtml neutralises markup in pasted client text', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;')
  assert.equal(escapeHtml('陳"小\'明 & 朋友'), '陳&quot;小&#39;明 &amp; 朋友')
})

test('escapeHtml tolerates empty and non-string values', () => {
  assert.equal(escapeHtml(), '')
  assert.equal(escapeHtml(null), '')
  assert.equal(escapeHtml(91234567), '91234567')
})
