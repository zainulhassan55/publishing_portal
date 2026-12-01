import { handler } from '@/lib/api'
import { relayPublishedFile, volumePath } from '@/lib/books/files'
import { publishedVolume } from '@/lib/books/volumes'
import { chapterItemId, isFreeItem } from '@/lib/cart/pricing'
import { getSeriesVolume } from '@/data/registry'
import { relayFreeFile } from '@/lib/shop/sale-files'

export const dynamic = 'force-dynamic'

/**
 * One chapter's PDF on this origin: …/volumes/{volume}/chapters/{seq}/pdf.
 *
 * An open-access volume from the admin panel serves its attached chapter PDF.
 * A volume sold through the shop (src/data/series/*) serves only the chapters
 * it gives away (VolumePrice.freeChapters); its other chapters are downloaded
 * after payment through /api/shop/download, never from here.
 */
export const GET = handler(async (request) => {
  const { slug, volume, rest } = volumePath(request)
  const download = new URL(request.url).searchParams.get('download') === '1'
  const v = await publishedVolume(slug, volume)
  if (v) {
    const chapter = v.chapters.find((c) => String(c.seq) === rest[1])
    if (!chapter) return new Response('Not found', { status: 404 })
    return relayPublishedFile(chapter.pdfUploadId, `${slug}-${v.slug}-ch${chapter.seq}.pdf`, download)
  }

  const n = Number(rest[1])
  const announced = getSeriesVolume(slug, volume)
  if (!announced || !Number.isInteger(n) || n < 1 || n > announced.contents.length) return new Response('Not found', { status: 404 })
  const itemId = chapterItemId(slug, announced.slug, n)
  if (!isFreeItem(itemId)) return new Response('This chapter is sold on its own or as part of the full e-book.', { status: 403 })
  return (await relayFreeFile(itemId, download)) ?? new Response('This chapter is not available yet. Please try again later.', { status: 404 })
})
