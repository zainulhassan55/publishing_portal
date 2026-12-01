import { enforceRateLimit, handler } from '@/lib/api'
import { getPaymentStatus, listPaymentOrders, paymentsConfigured } from '@/lib/pay/server'
import { getBuyer } from '@/lib/shop/buyer'
import { orderAccount, shopSignInHref } from '@/lib/shop/buyer-core'
import { orderIncludes, ownsOrder } from '@/lib/shop/delivery'
import { saleDownloadUrl } from '@/lib/shop/sale-files'

export const dynamic = 'force-dynamic'

const page = (status: number, text: string) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Download</title><div style="font:16px/1.6 system-ui,sans-serif;max-width:560px;margin:15vh auto;padding:0 16px;color:#1F2A36"><p>${text}</p><p><a href="/purchases">My purchases</a> · <a href="/contact">Contact us</a></p></div>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  )

/**
 * GET /api/shop/download?o=<order>&item=<item id>[&t=<order token>]
 *
 * Sends a buyer to a five-minute link for one PDF of a paid order. Allowed when
 * either
 *  - `t` is the order's token (the link on the order-complete page and in the
 *    confirmation email), checked by the payment Worker, or
 *  - the signed-in buyer placed the order (My purchases).
 * The order must be paid and contain the item. Each visit signs a fresh link,
 * so a copied storage URL stops working within minutes.
 */
export const GET = handler(async (request) => {
  enforceRateLimit(request, 'shop-download', 60)
  const q = new URL(request.url).searchParams
  const orderNo = q.get('o') ?? ''
  const itemId = q.get('item') ?? ''
  const token = q.get('t') ?? ''
  if (!paymentsConfigured() || !/^[\w-]{1,30}$/.test(orderNo)) return page(404, 'We could not find this order.')

  let items: string[] | null = null
  if (token) {
    const status = await getPaymentStatus(orderNo, token)
    if (status?.state === 'success') items = status.itemIds
  } else {
    const buyer = await getBuyer()
    const back = `/api/shop/download?${new URLSearchParams({ o: orderNo, item: itemId })}`
    if (!buyer) return Response.redirect(new URL(shopSignInHref(back), request.url), 303)
    const order = (await listPaymentOrders()).find((o) => o.orderNo === orderNo)
    if (order && order.status === 'paid' && ownsOrder(order.account, orderAccount(buyer).userName)) items = order.items.map((i) => i.id)
  }

  if (!items) return page(403, 'This download is available once the order is paid, to the account that placed it. If you signed in with a different account, sign in with the one you used at checkout.')
  if (!orderIncludes(items, itemId)) return page(403, 'This file is not part of the order.')
  const url = await saleDownloadUrl(itemId)
  if (!url) return page(503, 'Your payment is recorded, but this file is not ready to download yet. Please try again later, or contact us with your order number and we will email it to you.')
  return new Response(null, { status: 303, headers: { Location: url, 'Cache-Control': 'no-store' } })
})
