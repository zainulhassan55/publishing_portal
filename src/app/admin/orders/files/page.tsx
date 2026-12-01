import Link from 'next/link'
import { SaleFileUpload } from '@/components/admin/SaleFileUpload'
import { series as allSeries, visibleVolumes } from '@/data/registry'
import { requireAdminPage } from '@/lib/admin/guard'
import { isFreeItem, VOLUME_PRICES } from '@/lib/cart/pricing'
import { deliveryLabel, volumeItems } from '@/lib/shop/delivery'
import { saleFileInfo } from '@/lib/shop/sale-files'
import { storageConfigured } from '@/lib/storage'

export const dynamic = 'force-dynamic'

const muted = { color: 'var(--muted,#505C68)', fontSize: 13 } as const
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`

/**
 * The PDFs the shop delivers, one per sellable item: each priced volume's full
 * e-book and every chapter. A buyer can only download what is uploaded here;
 * a free chapter (VolumePrice.freeChapters) is public as soon as it is.
 */
export default async function AdminSaleFilesPage() {
  const { csrfToken } = await requireAdminPage()

  const volumes = allSeries
    .flatMap((s) => visibleVolumes(s).map((v) => ({ series: s, v })))
    .filter(({ series, v }) => VOLUME_PRICES[`${series.slug}/${v.slug}`])
  const rows = await Promise.all(
    volumes.map(async ({ series, v }) => ({
      series,
      v,
      items: await Promise.all(
        volumeItems(series.slug, v.slug, v.contents.length).map(async (id) => ({ id, info: await saleFileInfo(id) })),
      ),
    })),
  )

  return (
    <section>
      <p style={{ margin: 0, fontSize: 14 }}>
        <Link href="/admin/orders">← Chapter orders</Link>
      </p>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, margin: '8px 0 6px' }}>Files for sale</h1>
      <p style={{ ...muted, maxWidth: '75ch' }}>
        Buyers download these after paying: the full-book PDF for a full-book order, a chapter&apos;s PDF for a chapter. A chapter marked <strong>Free</strong> can be read by anyone
        from the book page. Files are kept private and every download link expires after five minutes.
      </p>
      {!storageConfigured() ? <p role="alert" style={{ color: '#7f1d1d' }}>File storage is not configured on this server (S3_* variables).</p> : null}
      {rows.map(({ series, v, items }) => (
        <div key={v.slug} style={{ margin: '24px 0' }}>
          <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>
            {series.code} · {v.title}{' '}
            <span style={muted}>
              ({items.filter((i) => i.info.present).length} of {items.length} uploaded)
            </span>
          </h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <tbody>
              {items.map(({ id, info }) => {
                const n = Number(id.split('/')[2])
                return (
                  <tr key={id} style={{ borderTop: '1px solid var(--line,#DCE1E6)' }}>
                    <td style={{ padding: '10px 8px', width: 110, fontWeight: 600, whiteSpace: 'nowrap' }}>{deliveryLabel(id)}</td>
                    <td style={{ padding: '10px 8px' }}>
                      {Number.isInteger(n) ? v.contents[n - 1] : 'Complete book'}
                      {isFreeItem(id) ? <strong style={{ marginLeft: 8, fontSize: 12, color: '#14532d', background: '#E8F6EE', padding: '2px 6px', borderRadius: 3 }}>Free</strong> : null}
                    </td>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap', color: info.present ? '#14532d' : '#7f1d1d' }}>{info.present ? `✓ ${mb(info.size)}` : 'Missing'}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'right' }}>
                      <SaleFileUpload itemId={id} present={info.present} csrfToken={csrfToken} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  )
}
