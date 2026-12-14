import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildBookCitations, buildChapterCitations, yearFrom, type BookCiteInput } from './citation.ts'

/**
 * Book and chapter citations are copied into manuscripts and imported into
 * reference managers, so the shape of each style and export is pinned here —
 * for an authored book (SISDT Vol 1) and an edited one.
 */

const authored: BookCiteInput = {
  title: 'Quantum-Safe Cyber Defense: Cryptography, Protocols, and Migration Strategies',
  people: ['Brij B. Gupta', 'Vijayan Sugumaran'],
  role: 'authors',
  year: '2026',
  seriesTitle: 'Studies in Intelligent Systems and Digital Technologies',
  volume: 1,
  isbn: '978-626-93492-0-3',
  doi: null,
  pages: null,
  url: 'https://www.nextgeniqpress.com/series/sisdt/volumes/quantum-safe-cyber-defense',
}

const edited: BookCiteInput = {
  ...authored,
  title: 'Agentic AI',
  people: ['Amara N. Okafor', 'Daniel Reyes'],
  role: 'editors',
  doi: '10.63521/sisdt.2027.2',
}

const chapter = {
  title: 'Post-Quantum Cryptography',
  authors: ['Brij B. Gupta', 'Vijayan Sugumaran'],
  pages: '25-48',
  doi: null,
  url: `${authored.url}#chapter-2`,
}

test('authored book in APA', () => {
  assert.equal(
    buildBookCitations(authored).apa,
    'Gupta, B. B., & Sugumaran, V. (2026). Quantum-Safe Cyber Defense: Cryptography, Protocols, and Migration Strategies (Vol. 1). NextGenIQ Press. https://www.nextgeniqpress.com/series/sisdt/volumes/quantum-safe-cyber-defense',
  )
})

test('edited book marks its editors and prefers the DOI', () => {
  const c = buildBookCitations(edited)
  assert.equal(c.apa, 'Okafor, A. N., & Reyes, D. (Eds.). (2026). Agentic AI (Vol. 1). NextGenIQ Press. https://doi.org/10.63521/sisdt.2027.2')
  assert.match(c.mla, /^Okafor, Amara N\., and Daniel Reyes, editors\. Agentic AI\./)
  assert.match(c.ieee, /^A\. N\. Okafor and D\. Reyes, Eds\., Agentic AI/)
  assert.match(c.bibtex, /editor {2}= \{Okafor, A\. N\. and Reyes, D\.\}/)
  assert.match(c.ris, /^ED {2}- Okafor, A\. N\.$/m)
  assert.match(c.endnote, /^%0 Edited Book$/m)
})

test('chapter of an authored book names no editors and normalises the page range', () => {
  const c = buildChapterCitations(chapter, authored)
  assert.equal(
    c.apa,
    'Gupta, B. B., & Sugumaran, V. (2026). Post-Quantum Cryptography. In Quantum-Safe Cyber Defense: Cryptography, Protocols, and Migration Strategies (Vol. 1, pp. 25–48). NextGenIQ Press. https://www.nextgeniqpress.com/series/sisdt/volumes/quantum-safe-cyber-defense#chapter-2',
  )
  assert.doesNotMatch(c.apa, /Eds?\./)
  assert.match(c.bibtex, /pages {5}= \{25--48\}/)
  assert.match(c.ris, /^SP {2}- 25$/m)
  assert.match(c.ris, /^EP {2}- 48$/m)
})

test('chapter of an edited book names the editors after "In"', () => {
  const c = buildChapterCitations({ ...chapter, authors: ['Lee Chen'] }, edited)
  assert.match(c.apa, /^Chen, L\. \(2026\)\. Post-Quantum Cryptography\. In A\. N\. Okafor & D\. Reyes \(Eds\.\), Agentic AI \(Vol\. 1, pp\. 25–48\)\./)
  assert.match(c.mla, /edited by Amara N\. Okafor and Daniel Reyes/)
  assert.match(c.bibtex, /^@incollection\{chen2026postquantum,$/m)
  assert.match(c.ris, /^TY {2}- CHAP$/m)
  assert.match(c.endnote, /^%E Reyes, D\.$/m)
})

test('every format is filled and an unknown year reads n.d.', () => {
  const c = buildBookCitations({ ...authored, year: null })
  assert.equal(Object.keys(c).length, 10)
  assert.ok(Object.values(c).every((v) => v.length > 0))
  assert.match(c.apa, /\(n\.d\.\)/)
})

test('yearFrom reads both date forms', () => {
  assert.equal(yearFrom('November 30, 2026'), '2026')
  assert.equal(yearFrom('2026-11-30T00:00:00Z'), '2026')
  assert.equal(yearFrom(null), null)
})

test('a book with its page range cites pp. 1–177 in every format', () => {
  const c = buildBookCitations({ ...authored, pages: '1-177' })
  assert.equal(
    c.apa,
    'Gupta, B. B., & Sugumaran, V. (2026). Quantum-Safe Cyber Defense: Cryptography, Protocols, and Migration Strategies (Vol. 1, pp. 1–177). NextGenIQ Press. https://www.nextgeniqpress.com/series/sisdt/volumes/quantum-safe-cyber-defense',
  )
  assert.match(c.mla, /NextGenIQ Press, 2026, pp\. 1–177, https/)
  assert.match(c.chicago, /NextGenIQ Press, 1–177\. https/)
  assert.match(c.harvard, /NextGenIQ Press, pp\. 1–177\. Available at/)
  assert.match(c.vancouver, /2026\. p\. 1–177\. \(/)
  assert.match(c.ieee, /NextGenIQ Press, 2026, pp\. 1–177\. \[Online\]/)
  assert.match(c.bibtex, /^ {2}pages {5}= \{1--177\},$/m)
  assert.match(c.ris, /^SP {2}- 1$/m)
  assert.match(c.ris, /^EP {2}- 177$/m)
  assert.match(c.endnote, /^%P 1–177$/m)
})
