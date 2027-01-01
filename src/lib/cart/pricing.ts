/**
 * Prices for e-books and their chapters, in US dollars and New Taiwan dollars.
 *
 * Book prices are the list prices submitted to the NCL ISBN Center in the
 * November 2026 batch (bookBatchAdd_NextGenIQ_2books.xls): Quantum-Safe Cyber
 * Defense NT$4,000 (US$120), Agentic and Generative AI NT$3,300 (US$100).
 *
 * A chapter on its own deliberately costs more than its share of the book
 * (book price ÷ chapters), within the publisher's US$15–25 range, so buying the
 * whole book stays the better deal: Quantum-Safe 8 chapters, $15 share → $25;
 * Agentic 9 chapters, $11.11 share → $20.
 *
 * Both currencies are FIXED list prices, not a live conversion (publisher,
 * November 2026): card payments through NewebPay charge the NT$ price, PayPal
 * charges the US$ price, and each is exactly what the site shows. The NT$
 * chapter prices follow the batch's ≈ NT$33 per US$1, rounded to clean
 * figures (Quantum-Safe NT$500 share → NT$800; Agentic NT$367 share → NT$650).
 *
 * A whole e-book is also sold as one cart item (bookItemId), at the book price.
 *
 * Prices are looked up here whenever they are shown, never stored in the cart,
 * so a change here reprices carts already in progress. The portal's
 * /api/checkout sends these prices to the payment Worker; the browser never does.
 */
export type VolumePrice = {
  /** Whole e-book, US$ (ISBN batch list price). */
  bookUsd: number
  /** Whole e-book, NT$, exactly as submitted to the NCL. */
  bookTwd: number
  /** One chapter, US$ (charged through PayPal). */
  chapterUsd: number
  /** One chapter, NT$ (charged through NewebPay). */
  chapterTwd: number
  /**
   * Chapters anyone may download without paying (publisher, December 2026:
   * chapter 1 of Quantum-Safe Cyber Defense, as a sample). They are never
   * sold: itemPrice() is null for them and checkout drops them from a cart.
   */
  freeChapters?: number[]
}

/** A price in both currencies. */
export type Money = { usd: number; twd: number }

/** Keyed by `<series slug>/<volume slug>`. A volume not listed here is not for sale yet. */
export const VOLUME_PRICES: Record<string, VolumePrice> = {
  'sisdt/quantum-safe-cyber-defense': { bookUsd: 120, bookTwd: 4000, chapterUsd: 25, chapterTwd: 800, freeChapters: [1] },
  'lnmri/agentic-generative-ai-intelligent-automation': { bookUsd: 100, bookTwd: 3300, chapterUsd: 20, chapterTwd: 650, freeChapters: [1] },
}

export const volumePrice = (seriesSlug: string, volumeSlug: string): VolumePrice | null => VOLUME_PRICES[`${seriesSlug}/${volumeSlug}`] ?? null

/** Last path segment of a full-book item id. */
export const BOOK_ITEM = 'book'

/** Stable cart id of a chapter: series, volume and chapter number. */
export const chapterItemId = (seriesSlug: string, volumeSlug: string, chapter: number) => `${seriesSlug}/${volumeSlug}/${chapter}`

/** Stable cart id of a whole e-book: `<series>/<volume>/book`. */
export const bookItemId = (seriesSlug: string, volumeSlug: string) => `${seriesSlug}/${volumeSlug}/${BOOK_ITEM}`

/** True for a whole-book item id. */
export const isBookItemId = (itemId: string) => itemId.split('/')[2] === BOOK_ITEM

/** `<series>/<volume>` of any item id: chapters and their book share it. */
export const volumeKeyOf = (itemId: string) => itemId.split('/').slice(0, 2).join('/')

/** True for a chapter its volume gives away (VolumePrice.freeChapters). */
export function isFreeItem(itemId: string): boolean {
  const [series, volume, part] = itemId.split('/')
  const n = Number(part)
  return Number.isInteger(n) && !!volumePrice(series ?? '', volume ?? '')?.freeChapters?.includes(n)
}

/** True when chapter `n` of a volume is free. */
export const isFreeChapter = (seriesSlug: string, volumeSlug: string, n: number) => isFreeItem(chapterItemId(seriesSlug, volumeSlug, n))

/** Price of a cart item (a chapter or a whole book) in both currencies; null when its volume has no price. */
export function itemPrice(itemId: string): Money | null {
  const [series, volume, part] = itemId.split('/')
  const p = volumePrice(series ?? '', volume ?? '')
  if (!p) return null
  if (part === BOOK_ITEM) return { usd: p.bookUsd, twd: p.bookTwd }
  if (isFreeItem(itemId)) return null
  return /^\d{1,3}$/.test(part ?? '') ? { usd: p.chapterUsd, twd: p.chapterTwd } : null
}

/** US$ price of a cart item; null when it has no price. */
export const itemPriceUsd = (itemId: string): number | null => itemPrice(itemId)?.usd ?? null

/** Sum of the given cart items in both currencies; an item without a price counts as 0 (checkout refuses it). */
export function cartTotal(itemIds: string[]): Money {
  let usd = 0
  let twd = 0
  for (const id of itemIds) {
    const p = itemPrice(id)
    if (p) {
      usd += p.usd
      twd += p.twd
    }
  }
  return { usd: Math.round(usd * 100) / 100, twd }
}

/** US$ total of the given cart items. */
export const cartTotalUsd = (itemIds: string[]) => cartTotal(itemIds).usd

/** "US $25.00": the style chapter prices take next to a chapter. */
export const formatUsd = (amount: number) => `US $${amount.toFixed(2)}`

/** "$25.00": the plain style used in the order summary. */
export const formatUsdShort = (amount: number) => `$${amount.toFixed(2)}`

/** "NT$4,000". */
export const formatTwd = (amount: number) => `NT$${amount.toLocaleString('en-US')}`

/** "US $25.00 · NT$800": both prices, US$ first. */
export const formatBoth = (m: Money) => `${formatUsd(m.usd)} · ${formatTwd(m.twd)}`
