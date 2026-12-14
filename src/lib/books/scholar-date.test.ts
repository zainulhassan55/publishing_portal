import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scholarDateFrom } from './scholar-date.ts'

test('free-text publication dates become Scholar dates', () => {
  assert.equal(scholarDateFrom('November 30, 2026'), '2026/11/30')
  assert.equal(scholarDateFrom('3 December 2026'), '2026/12/03')
  assert.equal(scholarDateFrom('2026-11-30'), '2026/11/30')
  assert.equal(scholarDateFrom('December 2026'), '2026/12')
  assert.equal(scholarDateFrom('2026'), '2026')
  assert.equal(scholarDateFrom('soon'), null)
  assert.equal(scholarDateFrom(null), null)
})
