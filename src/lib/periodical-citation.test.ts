import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildPeriodicalCitations, earliestYear, type PeriodicalCiteInput } from './periodical-citation.ts'

const journal: PeriodicalCiteInput = {
  title: 'Transactions on Quantum Computing and Information Security',
  kind: 'journal',
  publisher: 'NextGenIQ Press',
  issn: null,
  since: '2026',
  url: 'https://www.nextgeniqpress.com/journals/tqcis',
}

test('journal in APA, without an ISSN until one is assigned', () => {
  assert.equal(
    buildPeriodicalCitations(journal).apa,
    'Transactions on Quantum Computing and Information Security (2026–present). NextGenIQ Press. https://www.nextgeniqpress.com/journals/tqcis',
  )
})

test('an assigned ISSN is carried into styles and exports', () => {
  const c = buildPeriodicalCitations({ ...journal, issn: '1234-5678' })
  assert.match(c.apa, /NextGenIQ Press\. ISSN 1234-5678\. https:/)
  assert.match(c.bibtex, /issn {6}= \{1234-5678\}/)
  assert.match(c.ris, /^SN {2}- 1234-5678$/m)
  assert.match(c.bibtex, /^@misc\{tqcis,$/m)
})

test('nothing published yet means no year, not an invented one', () => {
  const c = buildPeriodicalCitations({ ...journal, since: null })
  assert.ok(Object.values(c).every((v) => !/\b20\d\d\b/.test(v)))
  assert.equal(Object.keys(c).length, 10)
})

test('a book series exports as a serial', () => {
  const c = buildPeriodicalCitations({ ...journal, kind: 'series', title: 'Studies in Intelligent Systems and Digital Technologies' })
  assert.match(c.ris, /^TY {2}- SER$/m)
  assert.doesNotMatch(c.ris, /^JF /m)
  assert.match(c.endnote, /^%0 Serial$/m)
})

test('earliestYear takes the lowest year across date forms', () => {
  assert.equal(earliestYear(['2027-01-04', 'November 30, 2026', null]), '2026')
  assert.equal(earliestYear([]), null)
})
