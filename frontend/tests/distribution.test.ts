// Run with: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { topOutcomes } from '../src/lib/distribution.ts'

test('joins the ideal and noisy results', () => {
  assert.deepEqual(topOutcomes({ '00': 0.5, '11': 0.5 }, { '00': 60, '01': 40 }, 100), [
    { bits: '00', ideal: 0.5, noisy: 0.6 },
    { bits: '11', ideal: 0.5, noisy: 0 },
    { bits: '01', ideal: 0, noisy: 0.4 },
  ])
})

test('keeps the largest outcomes, ties in bit order', () => {
  const rows = topOutcomes({ '10': 0.25, '01': 0.25, '00': 0.25, '11': 0.25 }, {}, 100, { limit: 2 })
  assert.deepEqual(rows.map((r) => r.bits), ['00', '01'])
})

test('always shows the expected bitstring', () => {
  const rows = topOutcomes({ '00': 0.9, '01': 0.09, '10': 0.01 }, {}, 100, { limit: 2, keep: '10' })
  assert.deepEqual(rows.map((r) => r.bits), ['00', '01', '10'])
})

test('does not repeat an expected bitstring already shown', () => {
  assert.equal(topOutcomes({ '0': 1 }, { '0': 100 }, 100, { keep: '0' }).length, 1)
})
