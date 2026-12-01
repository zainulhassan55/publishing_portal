import { getSeries, getSeriesVolume } from '@/data/registry'
import { isBookItemId } from '@/lib/cart/pricing'
import { deliverables, deliveryLabel } from '@/lib/shop/delivery'

/** The volume and chapter titles an item id stands for, from the series data. */
function titles(itemId: string): { volume: string; title: string } {
  const [series, volume, part] = itemId.split('/')
  const v = getSeriesVolume(series ?? '', volume ?? '')
  const code = getSeries(series ?? '')?.code ?? ''
  if (!v) return { volume: '', title: itemId }
  return { volume: `${code} · ${v.title}`, title: isBookItemId(itemId) ? v.title : (v.contents[Number(part) - 1] ?? '') }
}

/**
 * Download buttons for a paid order. Each goes through /api/shop/download,
 * which checks the order again and hands out a five-minute link, so the page
 * itself can be bookmarked or reopened from the email at any time.
 *
 * `token` is the order's token (order-complete page); without it the route
 * checks that the signed-in buyer placed the order (My purchases).
 */
export function OrderDownloads({ orderNo, itemIds, token }: { orderNo: string; itemIds: string[]; token?: string }) {
  const files = deliverables(itemIds)
  if (!files.length) return null
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {files.map((id) => {
        const t = titles(id)
        const href = `/api/shop/download?${new URLSearchParams({ o: orderNo, item: id, ...(token ? { t: token } : {}) })}`
        return (
          <li key={id} style={{ display: 'flex', gap: 16, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', padding: '12px 14px', border: '1px solid var(--line,#DCE1E6)', borderRadius: 4, background: 'var(--surface,#fff)' }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: '1 1 280px' }}>
              <span style={{ fontSize: 12.5, letterSpacing: '.05em', textTransform: 'uppercase', fontWeight: 700, color: 'var(--ink-3,#3C4854)' }}>{deliveryLabel(id)}</span>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 16.5, fontWeight: 600, lineHeight: 1.35, color: 'var(--ink,#101B27)' }}>{t.title}</span>
              {t.volume && !isBookItemId(id) ? <span style={{ fontSize: 13, color: 'var(--muted,#505C68)' }}>{t.volume}</span> : null}
            </span>
            <a href={href} rel="nofollow" style={{ background: 'var(--accent,#0C8375)', color: '#fff', padding: '9px 16px', borderRadius: 3, fontSize: 14.5, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}>
              Download PDF
            </a>
          </li>
        )
      })}
    </ul>
  )
}
