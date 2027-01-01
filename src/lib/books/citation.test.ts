import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildBookCitations, buildChapterCitations, sentenceCase, yearFrom, type BookCiteInput } from './citation.ts'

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

test('authored book in APA 7: sentence case, series and volume in parentheses', () => {
  assert.equal(
    buildBookCitations(authored).apa,
    'Gupta, B. B., & Sugumaran, V. (2026). Quantum-safe cyber defense: Cryptography, protocols, and migration strategies (Studies in Intelligent Systems and Digital Technologies, Vol. 1). NextGenIQ Press.',
  )
})

// The publisher's own model citations for LNMRI Vol 1 (January 2027), character for character.
test('LNMRI Vol 1 cites exactly as the publisher specified', () => {
  const c = buildBookCitations({
    title: 'Agentic and Generative Artificial Intelligence for Intelligent Automation',
    people: ['Kwok Tai Chui', 'Akshat Gaurav'],
    role: 'authors',
    year: '2026',
    seriesTitle: 'Lecture Notes in Multidisciplinary Research and Innovation',
    volume: 1,
    isbn: '978-626-93492-1-0',
    doi: null,
    pages: '1–288',
    url: 'https://www.nextgeniqpress.com/series/lnmri/volumes/agentic-generative-ai-intelligent-automation',
  })
  assert.equal(
    c.ieee,
    'K. T. Chui and A. Gaurav, Agentic and Generative Artificial Intelligence for Intelligent Automation, Lecture Notes in Multidisciplinary Research and Innovation, vol. 1. NextGenIQ Press, 2026, ISBN: 978-626-93492-1-0.',
  )
  assert.equal(
    c.apa,
    'Chui, K. T., & Gaurav, A. (2026). Agentic and generative artificial intelligence for intelligent automation (Lecture Notes in Multidisciplinary Research and Innovation, Vol. 1). NextGenIQ Press.',
  )
  assert.equal(
    c.springer,
    'Chui, K.T., Gaurav, A.: Agentic and Generative Artificial Intelligence for Intelligent Automation. Lecture Notes in Multidisciplinary Research and Innovation, vol. 1. NextGenIQ Press (2026). ISBN: 978-626-93492-1-0.',
  )
  assert.equal(
    c.bibtex,
    [
      '@book{chui2026agentic,',
      '  author    = {Chui, Kwok Tai and Gaurav, Akshat},',
      '  title     = {Agentic and Generative Artificial Intelligence for Intelligent Automation},',
      '  series    = {Lecture Notes in Multidisciplinary Research and Innovation},',
      '  volume    = {1},',
      '  publisher = {NextGenIQ Press},',
      '  year      = {2026},',
      '  isbn      = {978-626-93492-1-0}',
      '}',
    ].join('\n'),
  )
})

test('sentence case keeps acronyms and the word after a colon', () => {
  assert.equal(sentenceCase('Quantum-Safe Security for Cloud, IoT, and 6G Networks: A Survey'), 'Quantum-safe security for cloud, IoT, and 6G networks: A survey')
  assert.equal(sentenceCase('Agentic AI'), 'Agentic AI')
})

test('edited book marks its editors and prefers the DOI', () => {
  const c = buildBookCitations(edited)
  assert.equal(c.apa, 'Okafor, A. N., & Reyes, D. (Eds.). (2026). Agentic AI (Studies in Intelligent Systems and Digital Technologies, Vol. 1). NextGenIQ Press. https://doi.org/10.63521/sisdt.2027.2')
  assert.match(c.springer, /^Okafor, A\.N\., Reyes, D\. \(eds\.\): Agentic AI\./)
  assert.match(c.mla, /^Okafor, Amara N\., and Daniel Reyes, editors\. Agentic AI\./)
  assert.match(c.ieee, /^A\. N\. Okafor and D\. Reyes, Eds\., Agentic AI/)
  assert.match(c.bibtex, /editor {4}= \{Okafor, Amara N\. and Reyes, Daniel\}/)
  assert.match(c.ris, /^ED {2}- Okafor, A\. N\.$/m)
  assert.match(c.endnote, /^%0 Edited Book$/m)
})

test('chapter of an authored book names no editors and normalises the page range', () => {
  const c = buildChapterCitations(chapter, authored)
  assert.equal(
    c.apa,
    'Gupta, B. B., & Sugumaran, V. (2026). Post-quantum cryptography. In Quantum-safe cyber defense: Cryptography, protocols, and migration strategies (Vol. 1, pp. 25–48). NextGenIQ Press. https://www.nextgeniqpress.com/series/sisdt/volumes/quantum-safe-cyber-defense#chapter-2',
  )
  assert.equal(
    c.springer,
    'Gupta, B.B., Sugumaran, V.: Post-Quantum Cryptography. In: Quantum-Safe Cyber Defense: Cryptography, Protocols, and Migration Strategies. Studies in Intelligent Systems and Digital Technologies, vol. 1, pp. 25–48. NextGenIQ Press (2026).',
  )
  assert.doesNotMatch(c.apa, /Eds?\./)
  assert.match(c.bibtex, /pages {5}= \{25--48\}/)
  assert.match(c.ris, /^SP {2}- 25$/m)
  assert.match(c.ris, /^EP {2}- 48$/m)
})

test('chapter of an edited book names the editors after "In"', () => {
  const c = buildChapterCitations({ ...chapter, authors: ['Lee Chen'] }, edited)
  assert.match(c.apa, /^Chen, L\. \(2026\)\. Post-quantum cryptography\. In A\. N\. Okafor & D\. Reyes \(Eds\.\), Agentic AI \(Vol\. 1, pp\. 25–48\)\./)
  assert.match(c.mla, /edited by Amara N\. Okafor and Daniel Reyes/)
  assert.match(c.bibtex, /^@incollection\{chen2026postquantum,$/m)
  assert.match(c.ris, /^TY {2}- CHAP$/m)
  assert.match(c.endnote, /^%E Reyes, D\.$/m)
})

test('every format is filled and an unknown year reads n.d.', () => {
  const c = buildBookCitations({ ...authored, year: null })
  assert.equal(Object.keys(c).length, 11)
  assert.ok(Object.values(c).every((v) => v.length > 0))
  assert.match(c.apa, /\(n\.d\.\)/)
})

test('yearFrom reads both date forms', () => {
  assert.equal(yearFrom('November 30, 2026'), '2026')
  assert.equal(yearFrom('2026-11-30T00:00:00Z'), '2026')
  assert.equal(yearFrom(null), null)
})

test('a book with its page range cites pp. 1–177 where the style carries pages', () => {
  const c = buildBookCitations({ ...authored, pages: '1-177' })
  // APA, IEEE, Springer and BibTeX follow the publisher's models, which give no pages (January 2027).
  for (const f of ['apa', 'ieee', 'springer', 'bibtex'] as const) assert.doesNotMatch(c[f], /177/)
  assert.match(c.plain, /\(Vol\. 1, pp\. 1–177\)/)
  assert.match(c.mla, /NextGenIQ Press, 2026, pp\. 1–177, https/)
  assert.match(c.chicago, /NextGenIQ Press, 1–177\. https/)
  assert.match(c.harvard, /NextGenIQ Press, pp\. 1–177\. Available at/)
  assert.match(c.vancouver, /2026\. p\. 1–177\. \(/)
  assert.match(c.ris, /^SP {2}- 1$/m)
  assert.match(c.ris, /^EP {2}- 177$/m)
  assert.match(c.endnote, /^%P 1–177$/m)
})
