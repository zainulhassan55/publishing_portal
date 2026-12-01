import { BOOK_ITEM, isBookItemId, volumePrice } from '../cart/pricing.ts'

/**
 * Which file a shop item is, and who may have it. Pure, so it is unit-tested
 * and shared by the download route, the order pages and the admin file screen.
 *
 * The PDFs readers buy live in the private publications bucket at fixed keys,
 * one per item: `sales/<series>/<volume>/chapter-<n>.pdf` for a chapter and
 * `sales/<series>/<volume>/book.pdf` for the whole e-book. An administrator
 * uploads them under Admin → Orders → Files; nothing else writes there.
 */

/** chapterItemId() `<series>/<volume>/<n>` or bookItemId() `<series>/<volume>/book`. */
export const ITEM_ID = /^[a-z0-9-]{2,40}\/[a-z0-9-]{1,120}\/(\d{1,3}|book)$/

/** Storage key of an item's PDF. */
export function saleFileKey(itemId: string): string {
  const [series, volume, part] = itemId.split('/')
  return `sales/${series}/${volume}/${part === BOOK_ITEM ? 'book' : `chapter-${Number(part)}`}.pdf`
}

/** The name a reader's download saves under, e.g. "quantum-safe-cyber-defense-chapter-2.pdf". */
export function saleFileName(itemId: string): string {
  const [, volume, part] = itemId.split('/')
  return part === BOOK_ITEM ? `${volume}.pdf` : `${volume}-chapter-${Number(part)}.pdf`
}

/** "Full e-book" or "Chapter 3". */
export const deliveryLabel = (itemId: string) => (isBookItemId(itemId) ? 'Full e-book' : `Chapter ${Number(itemId.split('/')[2])}`)

/**
 * The files a paid order delivers: exactly the items bought, whole books first.
 * A whole book is one PDF of the complete book.
 */
export function deliverables(itemIds: string[]): string[] {
  const ids = [...new Set(itemIds.filter((id) => ITEM_ID.test(id)))]
  return ids.sort((a, b) => Number(isBookItemId(b)) - Number(isBookItemId(a)) || a.localeCompare(b, 'en', { numeric: true }))
}

/** True when an order with these items may download `itemId`. */
export const orderIncludes = (itemIds: string[], itemId: string) => ITEM_ID.test(itemId) && deliverables(itemIds).includes(itemId)

/** Every item a priced volume sells or gives away: the whole book, then chapters 1…n. */
export function volumeItems(seriesSlug: string, volumeSlug: string, chapters: number): string[] {
  if (!volumePrice(seriesSlug, volumeSlug)) return []
  return [`${seriesSlug}/${volumeSlug}/${BOOK_ITEM}`, ...Array.from({ length: chapters }, (_, i) => `${seriesSlug}/${volumeSlug}/${i + 1}`)]
}

/**
 * Whether a signed-in buyer placed an order: the order's recorded account
 * (orderAccount(): the OJS user name, or "Google: <email>") must match exactly.
 * Email alone is not enough, because an OJS account's email is not verified.
 */
export const ownsOrder = (orderAccountName: string | null | undefined, buyerAccountName: string) => !!orderAccountName && orderAccountName === buyerAccountName
