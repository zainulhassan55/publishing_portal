import type { Metadata } from 'next'
import Link from 'next/link'
import { OrderDownloads } from '@/components/cart/OrderDownloads'
import { ShopShell } from '@/components/cart/ShopShell'
import { formatTwd, formatUsd } from '@/lib/cart/pricing'
import { taipei } from '@/lib/pay/display'
import { listPaymentOrders, paymentsConfigured, type OrderSummary } from '@/lib/pay/server'
import { requireBuyerPage } from '@/lib/shop/buyer'
import { orderAccount } from '@/lib/shop/buyer-core'
import { ownsOrder } from '@/lib/shop/delivery'

export const metadata: Metadata = { title: 'My purchases', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

/**
 * Every paid order the signed-in buyer placed, with its downloads. Orders are
 * matched on the account recorded at checkout (OJS user name, or the Google
 * email for a Google sign-in), so a buyer sees them again by signing in the
 * same way they did when paying.
 */
export default async function PurchasesPage() {
  const buyer = await requireBuyerPage('/purchases')
  const account = orderAccount(buyer).userName

  let orders: OrderSummary[] = []
  let error = ''
  if (paymentsConfigured() && process.env.PAY_ADMIN_TOKEN) {
    try {
      orders = (await listPaymentOrders()).filter((o) => o.status === 'paid' && ownsOrder(o.account, account))
    } catch {
      error = 'We could not load your orders just now. Please try again in a minute, or use the link in your order confirmation email.'
    }
  }

  return (
    <ShopShell crumb="My purchases" title="My purchases">
      <div style={{ maxWidth: '72ch', padding: '20px 0', borderTop: '1px solid var(--line,#DCE1E6)', fontSize: 15.5, lineHeight: 1.6, color: 'var(--ink-2,#1F2A36)' }}>
        <p style={{ margin: '0 0 20px', fontSize: 14, color: 'var(--muted,#505C68)' }}>
          Signed in as <strong>{buyer.email}</strong>
          {buyer.kind === 'google' ? ' with Google' : ''}. Orders placed while signed in another way are not listed here; their confirmation emails have download links.
        </p>
        {error ? <p role="alert" style={{ color: '#7f1d1d' }}>{error}</p> : null}
        {!error && orders.length === 0 ? (
          <p>
            No purchases yet. <Link href="/series">Browse the book series</Link>.
          </p>
        ) : null}
        {orders.map((o) => (
          <section key={o.orderNo} style={{ margin: '0 0 28px' }}>
            <h2 style={{ margin: '0 0 10px', fontSize: 16, fontWeight: 600 }}>
              Order {o.orderNo}
              <span style={{ fontWeight: 400, color: 'var(--muted,#505C68)' }}>
                {' · '}
                {taipei(o.payTime ?? o.createdAt)}
                {' · '}
                {o.paidTwd ? formatTwd(o.paidTwd) : formatUsd(o.paidUsd ?? o.totalUsd)}
              </span>
            </h2>
            <OrderDownloads orderNo={o.orderNo} itemIds={o.items.map((i) => i.id)} />
          </section>
        ))}
        <p style={{ marginTop: 8, fontSize: 14 }}>
          A file missing or not opening? <Link href="/contact">Contact us</Link> with the order number.
        </p>
      </div>
    </ShopShell>
  )
}
