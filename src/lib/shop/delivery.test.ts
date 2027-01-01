import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cartTotal, isFreeChapter, isFreeItem, itemPrice } from '../cart/pricing.ts'
import { deliverables, deliveryLabel, orderIncludes, ownsOrder, saleFileKey, saleFileName, volumeItems } from './delivery.ts'

const QS = 'sisdt/quantum-safe-cyber-defense'
const AG = 'lnmri/agentic-generative-ai-intelligent-automation'

test('chapter 1 of Quantum-Safe is free and never priced; its other chapters and the book are sold', () => {
  assert.equal(isFreeItem(`${QS}/1`), true)
  assert.equal(isFreeChapter('sisdt', 'quantum-safe-cyber-defense', 1), true)
  assert.equal(itemPrice(`${QS}/1`), null)
  assert.deepEqual(itemPrice(`${QS}/2`), { usd: 25, twd: 800 })
  assert.deepEqual(itemPrice(`${QS}/book`), { usd: 120, twd: 4000 })
  assert.equal(isFreeItem(`${QS}/book`), false)
  assert.deepEqual(cartTotal([`${QS}/1`, `${QS}/2`]), { usd: 25, twd: 800 })
})

test('the Agentic AI book gives chapter 1 away too, and sells the rest (January 2027)', () => {
  assert.equal(isFreeItem(`${AG}/1`), true)
  for (let n = 2; n <= 9; n++) assert.equal(isFreeItem(`${AG}/${n}`), false)
  assert.equal(isFreeItem(`${AG}/book`), false)
})

test('each item has one fixed storage key and a readable file name', () => {
  assert.equal(saleFileKey(`${QS}/2`), 'sales/sisdt/quantum-safe-cyber-defense/chapter-2.pdf')
  assert.equal(saleFileKey(`${QS}/book`), 'sales/sisdt/quantum-safe-cyber-defense/book.pdf')
  assert.equal(saleFileName(`${QS}/2`), 'quantum-safe-cyber-defense-chapter-2.pdf')
  assert.equal(saleFileName(`${QS}/book`), 'quantum-safe-cyber-defense.pdf')
  assert.equal(deliveryLabel(`${QS}/book`), 'Full e-book')
  assert.equal(deliveryLabel(`${QS}/7`), 'Chapter 7')
})

test('an order delivers exactly what was bought, whole books first, chapters in number order', () => {
  assert.deepEqual(deliverables([`${QS}/10`, `${QS}/2`, `${AG}/book`, `${QS}/2`, 'junk']), [`${AG}/book`, `${QS}/2`, `${QS}/10`])
  assert.equal(orderIncludes([`${QS}/2`], `${QS}/2`), true)
  assert.equal(orderIncludes([`${QS}/2`], `${QS}/3`), false)
  assert.equal(orderIncludes([`${QS}/book`], `${QS}/3`), false, 'a book order delivers the book PDF, not chapter files')
  assert.equal(orderIncludes([`${QS}/2`], '../../etc/passwd'), false)
})

test('a priced volume lists its book and every chapter; an unpriced one nothing', () => {
  assert.deepEqual(volumeItems('sisdt', 'quantum-safe-cyber-defense', 3), [`${QS}/book`, `${QS}/1`, `${QS}/2`, `${QS}/3`])
  assert.deepEqual(volumeItems('sisdt', 'not-for-sale', 3), [])
})

test('only the exact account that placed an order owns it', () => {
  assert.equal(ownsOrder('jdoe', 'jdoe'), true)
  assert.equal(ownsOrder('Google: a@b.co', 'Google: a@b.co'), true)
  assert.equal(ownsOrder('jdoe', 'Google: jdoe@b.co'), false)
  assert.equal(ownsOrder(null, 'jdoe'), false)
  assert.equal(ownsOrder('', ''), false)
})
