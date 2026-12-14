import { test } from 'node:test'
import assert from 'node:assert/strict'
import { issueNumber, pageRange, pdfHrefFromGalleys } from './galleys.ts'

const view = (id: number) => `https://www.nextgeniqpress.com/ojs/index.php/TQCIS/article/view/36/${id}`
const download = (id: number) => `https://www.nextgeniqpress.com/ojs/index.php/TQCIS/article/download/36/${id}`

test('a galley labelled PDF is the PDF, as a download address', () => {
  assert.equal(pdfHrefFromGalleys([{ label: 'HTML', urlPublished: view(1) }, { label: 'PDF', urlPublished: view(2) }]), download(2))
  assert.equal(pdfHrefFromGalleys([{ label: 'Full text pdf', urlPublished: view(3) }]), download(3))
})

test('an unlabelled PDF is found by its file type, or as the only galley', () => {
  assert.equal(pdfHrefFromGalleys([{ label: 'HTML', urlPublished: view(1) }, { label: 'Full text', urlPublished: view(2), file: { mimetype: 'application/pdf' } }]), download(2))
  assert.equal(pdfHrefFromGalleys([{ label: 'Article', urlPublished: view(4) }]), download(4))
})

test('no galley, or several with none a PDF, gives no PDF', () => {
  assert.equal(pdfHrefFromGalleys(undefined), undefined)
  assert.equal(pdfHrefFromGalleys([]), undefined)
  assert.equal(pdfHrefFromGalleys([{ label: 'HTML', urlPublished: view(1) }, { label: 'XML', urlPublished: view(2) }]), undefined)
  assert.equal(pdfHrefFromGalleys([{ label: 'PDF' }]), undefined, 'a galley with no address is skipped')
})

test('a remote galley is linked as it is', () => {
  assert.equal(pdfHrefFromGalleys([{ label: 'PDF', urlRemote: 'https://example.org/paper.pdf', urlPublished: view(5) }]), 'https://example.org/paper.pdf')
})

test('an empty or missing issue number is issue 1, never 0', () => {
  assert.equal(issueNumber(''), 1)
  assert.equal(issueNumber(undefined), 1)
  assert.equal(issueNumber(null), 1)
  assert.equal(issueNumber('3'), 3)
  assert.equal(issueNumber(2), 2)
  assert.equal(issueNumber('abc'), 1)
})

test('OJS pages become an en-dash range, empty is unknown', () => {
  assert.equal(pageRange('1-23'), '1–23')
  assert.equal(pageRange(' 45 – 67 '), '45–67')
  assert.equal(pageRange('12'), '12')
  assert.equal(pageRange(''), undefined)
  assert.equal(pageRange(undefined), undefined)
})
