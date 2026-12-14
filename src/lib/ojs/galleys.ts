/**
 * Reading an OJS publication's galleys and issue for the harvest
 * (scripts/harvest.ts). Plain TypeScript with no imports: the harvest runs on
 * the server from the release folder, and scripts/deploy.sh copies this file
 * there beside it.
 */

export type OjsGalley = {
  label?: string
  urlPublished?: string
  /** Set when the galley links to a file hosted elsewhere instead of an upload. */
  urlRemote?: string | null
  /** The uploaded file, when OJS includes it. */
  file?: { mimetype?: string } | null
}

/**
 * The address of a publication's PDF, or undefined when it has none.
 *
 * The PDF galley is the one labelled "PDF" (any case, e.g. "Full text PDF"),
 * else the first whose uploaded file is a PDF, else the only galley there is,
 * because an editor may label it "Full text" or "Article". `urlPublished` is
 * OJS's galley *page* (HTML around its own viewer); the file itself is the same
 * path under /download/, which a PDF link, Google Scholar's citation_pdf_url
 * and the portal's viewer all need. A remote galley is linked as it is.
 */
export function pdfHrefFromGalleys(galleys: OjsGalley[] | undefined): string | undefined {
  const list = (galleys ?? []).filter((g) => g.urlPublished || g.urlRemote)
  const galley =
    list.find((g) => /pdf/i.test(g.label ?? '')) ?? list.find((g) => g.file?.mimetype === 'application/pdf') ?? (list.length === 1 ? list[0] : undefined)
  if (!galley) return undefined
  if (galley.urlRemote) return galley.urlRemote
  return galley.urlPublished?.replace('/article/view/', '/article/download/')
}

/**
 * An OJS issue number as a number. OJS keeps it as text and may leave it empty
 * for a volume-only issue ("Vol. 1 (2026)"); `Number('')` is 0, which would put
 * the issue and its articles under "Issue 0". Empty or unreadable means 1.
 */
export const issueNumber = (value: string | number | undefined | null): number => {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : 1
}

/**
 * An OJS "Pages" value as the portal stores it: "1-23" or "1 – 23" becomes
 * "1–23" (en dash), which the citations and Scholar's citation_firstpage /
 * citation_lastpage split on. Empty means unknown.
 */
export const pageRange = (value: string | undefined | null): string | undefined => {
  const pages = value?.trim()
  return pages ? pages.replace(/\s*[-‐‑–—]+\s*/, '–') : undefined
}
