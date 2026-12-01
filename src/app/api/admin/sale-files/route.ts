import { handler, jsonError, jsonOk, readJson } from '@/lib/api'
import { recordAudit } from '@/lib/admin/audit'
import { requireAdminApi } from '@/lib/admin/guard'
import { getSeriesVolume } from '@/data/registry'
import { ITEM_ID, saleFileKey, volumeItems } from '@/lib/shop/delivery'
import { copyObject, deleteObject, headObject, presignUpload, readHead, storageConfigured } from '@/lib/storage'

export const dynamic = 'force-dynamic'

/** Largest shop PDF accepted: the full Quantum-Safe book is 3.3 MB. */
const MAX_BYTES = 100 * 1024 * 1024

type Body = { action?: unknown; itemId?: unknown }

/** True when `itemId` is a book or chapter of a priced volume in the series data. */
function knownItem(itemId: string): boolean {
  if (!ITEM_ID.test(itemId)) return false
  const [series, volume] = itemId.split('/')
  const v = getSeriesVolume(series ?? '', volume ?? '')
  return !!v && volumeItems(series ?? '', v.slug, v.contents.length).includes(itemId)
}

/**
 * Uploads the PDF a shop item delivers (Admin → Chapter orders → Files).
 *
 * Two steps, so a half-finished or wrong upload never replaces a good file:
 *  - `sign`: a presigned PUT to a staging key next to the real one;
 *  - `finish`: checks the staged object is a PDF of sane size, copies it over
 *    the real key, removes the staging copy and records the upload in the
 *    admin activity log.
 */
export const POST = handler(async (request) => {
  const auth = await requireAdminApi(request, { mutating: true })
  if (!auth.ok) return auth.response
  if (!storageConfigured()) return jsonError('unavailable', 503, { message: 'File storage is not configured on this server.' })

  const body = await readJson<Body>(request)
  const itemId = typeof body.itemId === 'string' ? body.itemId : ''
  if (!knownItem(itemId)) return jsonError('validation', 422, { errors: [{ field: 'itemId', message: 'Unknown book or chapter.' }] })
  const key = saleFileKey(itemId)
  const staging = `${key}.upload`

  if (body.action === 'sign') {
    return jsonOk({ ok: true, url: await presignUpload('publications', staging, 'application/pdf', 900) })
  }

  if (body.action === 'finish') {
    const info = await headObject('publications', staging)
    if (!info) return jsonError('validation', 422, { errors: [{ field: 'file', message: 'The upload did not arrive. Try again.' }] })
    const head = new TextDecoder().decode(await readHead('publications', staging, 5))
    if (head !== '%PDF-' || info.size > MAX_BYTES) {
      await deleteObject('publications', staging)
      return jsonError('validation', 422, { errors: [{ field: 'file', message: head !== '%PDF-' ? 'That file is not a PDF.' : 'That file is larger than 100 MB.' }] })
    }
    const before = await headObject('publications', key)
    await copyObject('publications', staging, key)
    await deleteObject('publications', staging)
    await recordAudit({
      actor: auth.context.user,
      action: 'sale_file.uploaded',
      targetType: 'sale_file',
      targetId: itemId,
      before: before ? { size: before.size } : null,
      after: { size: info.size, key },
      request,
    })
    return jsonOk({ ok: true, size: info.size })
  }

  return jsonError('validation', 422, { errors: [{ field: 'action', message: 'Unknown action.' }] })
})
