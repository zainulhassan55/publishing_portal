import { getObject, headObject, presignDownload, storageConfigured } from '@/lib/storage'
import { saleFileKey, saleFileName } from './delivery'

/**
 * Server side of shop file delivery (keys and rules: ./delivery.ts).
 *
 * Paid files are never relayed by a public route: a reader who is entitled to
 * one gets a presigned GET valid for five minutes (saleDownloadUrl), so the
 * link in the address bar is useless once shared. Free chapters are relayed by
 * the volume's own chapter-PDF route with ordinary caching (relayFreeFile).
 */

export type SaleFileInfo = { present: boolean; size: number }

/** Whether an item's PDF has been uploaded; `present: false` also when storage is not configured. */
export async function saleFileInfo(itemId: string): Promise<SaleFileInfo> {
  if (!storageConfigured()) return { present: false, size: 0 }
  try {
    const info = await headObject('publications', saleFileKey(itemId))
    return info ? { present: true, size: info.size } : { present: false, size: 0 }
  } catch {
    return { present: false, size: 0 }
  }
}

/** A five-minute link that saves the item's PDF, or null when the file is not there yet. */
export async function saleDownloadUrl(itemId: string): Promise<string | null> {
  if (!(await saleFileInfo(itemId)).present) return null
  return presignDownload('publications', saleFileKey(itemId), saleFileName(itemId), 300)
}

/** A free chapter's PDF, streamed from storage; null when it has not been uploaded. */
export async function relayFreeFile(itemId: string, download: boolean): Promise<Response | null> {
  if (!storageConfigured()) return null
  const object = await getObject('publications', saleFileKey(itemId))
  if (!object?.body) return null
  const headers: Record<string, string> = {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${saleFileName(itemId)}"`,
    'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    'X-Content-Type-Options': 'nosniff',
  }
  const length = object.headers.get('content-length')
  if (length) headers['Content-Length'] = length
  return new Response(object.body, { status: 200, headers })
}
