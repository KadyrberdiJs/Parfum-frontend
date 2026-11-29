import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { api } from '../lib/api'
import type { OrderStatus } from '../lib/types'
import { dateTime, ORDER_STATUS, tmt } from './format'
import { PaymentModal, PaymentsList, ReturnModal, ReturnStatusBadge } from './money'
import { ReturnDetail } from './pages/ReturnsPage'
import type { AdminOrder, Dues, ProductReturn } from './types'
import { Badge, Button, errorText, Field, Input, Modal, useApi, useUi } from './ui'
import { useT } from './i18n'

const MIN_DELIVERY_FEE = 20

export function OrderModal({ order, onClose, onChanged }: { order: AdminOrder | null; onClose: () => void; onChanged: (order: AdminOrder) => void }) {
  const a = useT()
  const { toast, confirm } = useUi()
  const [fee, setFee] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    if (order) setFee(Number(order.deliveryFee).toString())
  }, [order])

  if (!order) return null
  const finished = order.status === 'COMPLETED' || order.status === 'CANCELLED'
  const isDelivery = order.fulfillmentType === 'DELIVERY'

  const setStatus = async (status: OrderStatus) => {
    if (status === 'CANCELLED') {
      const ok = await confirm({
        title: a('Cancel order #{id}?', { id: order.id }),
        message: a('The perfume is returned to stock. A cancelled order cannot be reopened.'),
        confirmLabel: a('Cancel order'),
        danger: true,
      })
      if (!ok) return
    }
    setBusy(status)
    try {
      const updated = await api<AdminOrder>(`/orders/${order.id}/status`, { method: 'PATCH', body: { status } })
      onChanged(updated)
      toast(a('Order #{id}: {status}.', { id: order.id, status: a(ORDER_STATUS[status].label) }))
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  const saveFee = async () => {
    const value = Number(fee)
    if (!Number.isFinite(value) || value < MIN_DELIVERY_FEE) return toast(a('The delivery fee is at least {min} TMT.', { min: MIN_DELIVERY_FEE }), 'error')
    setBusy('fee')
    try {
      const updated = await api<AdminOrder>(`/orders/${order.id}/delivery-fee`, { method: 'PATCH', body: { deliveryFee: value } })
      onChanged(updated)
      toast(a('Delivery fee saved.'))
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  const copyForCourier = async () => {
    const lines = [
      `${a('Order #{id}', { id: order.id })} (${isDelivery ? a('Delivery') : a('Boutique pickup')})`,
      `${a('Customer')}: ${order.fullName}`,
      `${a('Phone')}: ${order.phone}`,
      ...(order.address ? [`${a('Address')}: ${order.address}`] : []),
      ...(order.note ? [`${a('Note')}: ${order.note}`] : []),
      '',
      `${a('Items')}:`,
      ...order.items.map((item) => `- ${item.productName}${item.brand ? ` (${item.brand})` : ''} · ${item.ml} ml × ${item.quantity}${item.discountPercent ? ` (-${item.discountPercent}%)` : ''} = ${tmt(item.lineTotal)}`),
      ...(Number(order.discountTotal) > 0 ? [`${a('Discount')}: -${tmt(order.discountTotal!)}`] : []),
      ...(order.giftPackageName
        ? [
            `${a('Gift')}: ${order.giftPackageName}${order.giftRecipient ? ` (${a('for {name}', { name: order.giftRecipient })})` : ''}${Number(order.giftFee) > 0 ? ` — ${tmt(order.giftFee)}` : ''}`,
            ...(order.giftMessage ? [`${a('Card')}: "${order.giftMessage}"`] : []),
          ]
        : []),
      ...(isDelivery ? [`${a('Delivery fee')}: ${tmt(order.deliveryFee)}`] : []),
      `${a('Total')}: ${tmt(order.total)}`,
    ]
    const text = lines.join('\n')
    try {
      await navigator.clipboard.writeText(text)
      toast(a('Order summary copied for courier.'))
    } catch {
      toast(a('Could not access clipboard.'), 'error')
    }
  }

  return (
    <Modal
      open
      wide
      title={a('Order #{id}', { id: order.id })}
      description={`${dateTime(order.createdAt)} · ${isDelivery ? a('Delivery') : a('Boutique pickup')}`}
      onClose={onClose}
      footer={
        finished ? (
          <Button onClick={onClose}>{a('Close')}</Button>
        ) : (
          <>
            <Button variant="danger" loading={busy === 'CANCELLED'} onClick={() => void setStatus('CANCELLED')}>
              {a('Cancel order')}
            </Button>
            {order.status === 'PENDING' ? (
              <Button variant="primary" icon="check" loading={busy === 'CONFIRMED'} onClick={() => void setStatus('CONFIRMED')}>
                {a('Confirm order')}
              </Button>
            ) : (
              <Button variant="primary" icon="check" loading={busy === 'COMPLETED'} onClick={() => void setStatus('COMPLETED')}>
                {a('Mark as completed')}
              </Button>
            )}
          </>
        )
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={ORDER_STATUS[order.status].tone}>{a(ORDER_STATUS[order.status].label)}</Badge>
          {order.status === 'PENDING' && <span className="text-[13px] text-stone-500">{a('Call the customer to confirm the order and the delivery fee.')}</span>}
        </div>
        <Button type="button" size="sm" onClick={() => void copyForCourier()}>
          {a('Copy for courier')}
        </Button>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-5">
        <div className="rounded-xl border border-stone-200 p-3.5 sm:rounded-md sm:p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-stone-400">{a('Customer')}</p>
          <p className="font-medium text-stone-900">{order.fullName}</p>
          <a href={`tel:${order.phone.replace(/\s/g, '')}`} className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-100">
            <Icon name="phone" size={15} />
            {order.phone}
          </a>
          {order.address && <p className="mt-2.5 text-sm text-stone-600">{order.address}</p>}
          {order.note && <p className="mt-2 rounded-lg bg-stone-50 px-3 py-2 text-[13px] text-stone-600">“{order.note}”</p>}
          {!order.userId && <p className="mt-2 text-xs text-stone-400">{a('Guest checkout')}</p>}
        </div>
        {order.giftPackageName ? (
          <div className="rounded-xl border border-brand-100 bg-brand-50 p-3.5 sm:rounded-md sm:p-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-brand-700">{a('Gift wrapping')}</p>
            <p className="font-medium">{order.giftPackageName}</p>
            {order.giftRecipient && <p className="mt-1 text-stone-700">{a('Label')}: “{a('for {name}', { name: order.giftRecipient })}”</p>}
            {order.giftMessage && <p className="mt-2 whitespace-pre-line rounded bg-white/70 px-3 py-2 text-[13px] text-stone-700">{order.giftMessage}</p>}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-stone-200 p-3.5 text-[13px] text-stone-500 sm:rounded-md sm:p-4">{a('No gift wrapping.')}</div>
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-stone-200 sm:mt-5 sm:rounded-md">
        {/* Mobile items list */}
        <ul className="divide-y divide-stone-100 sm:hidden">
          {order.items.map((item) => {
            const originalLine = item.originalUnitPrice ? Number(item.originalUnitPrice) * item.quantity : null
            return (
              <li key={item.id} className="flex items-start justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-medium text-stone-900">
                    <span>{item.productName}</span>
                    {item.discountPercent ? <Badge tone="brand">-{item.discountPercent}%</Badge> : null}
                  </p>
                  {item.brand && <p className="text-xs text-stone-500">{item.brand}</p>}
                  <p className="mt-0.5 text-xs text-stone-500">
                    {item.ml} ml × {item.quantity}
                  </p>
                </div>
                <span className="flex shrink-0 flex-col items-end">
                  {originalLine !== null && <span className="text-xs text-stone-400 line-through">{tmt(originalLine)}</span>}
                  <span className="text-sm font-medium text-stone-900">{tmt(item.lineTotal)}</span>
                </span>
              </li>
            )
          })}
        </ul>

        {/* Desktop items table */}
        <table className="hidden w-full text-left sm:table">
          <thead className="bg-stone-50 text-xs text-stone-500">
            <tr>
              <th className="px-4 py-2 font-medium">{a('Fragrance')}</th>
              <th className="px-4 py-2 font-medium">{a('Size')}</th>
              <th className="px-4 py-2 text-right font-medium">{a('Qty')}</th>
              <th className="px-4 py-2 text-right font-medium">{a('Total')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {order.items.map((item) => {
              const originalLine = item.originalUnitPrice ? Number(item.originalUnitPrice) * item.quantity : null
              return (
                <tr key={item.id}>
                  <td className="px-4 py-2.5">
                    <span className="flex items-center gap-2 font-medium">
                      <span>{item.productName}</span>
                      {item.discountPercent ? <Badge tone="brand">-{item.discountPercent}%</Badge> : null}
                    </span>
                    {item.brand && <span className="block text-xs text-stone-500">{item.brand}</span>}
                  </td>
                  <td className="px-4 py-2.5 text-stone-600">{item.ml} ml</td>
                  <td className="px-4 py-2.5 text-right">{item.quantity}</td>
                  <td className="px-4 py-2.5 text-right">
                    {originalLine !== null && <span className="mr-1.5 text-xs text-stone-400 line-through">{tmt(originalLine)}</span>}
                    <span>{tmt(item.lineTotal)}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <dl className="space-y-1 border-t border-stone-200 bg-stone-50 px-3.5 py-3 text-[13px] sm:px-4">
          <Row label={a('Fragrances')} value={tmt(order.itemsTotal)} />
          {Number(order.discountTotal) > 0 && <Row label={a('Discount')} value={`-${tmt(order.discountTotal!)}`} />}
          {Number(order.giftFee) > 0 && <Row label={a('Gift wrapping')} value={tmt(order.giftFee)} />}
          <Row label={isDelivery ? a('Delivery') : a('Pickup')} value={isDelivery ? tmt(order.deliveryFee) : a('Free')} />
          <div className="flex justify-between pt-1 text-sm font-semibold">
            <dt>{a('Total')}</dt>
            <dd>{tmt(order.total)}</dd>
          </div>
        </dl>
      </div>

      {isDelivery && !finished && (
        <div className="mt-4 sm:mt-5">
          <Field label={a('Delivery fee (TMT)')} htmlFor="fee" hint={a('Agreed on the phone; at least {min} TMT.', { min: MIN_DELIVERY_FEE })}>
            <div className="flex items-center gap-2">
              <Input id="fee" type="number" min={MIN_DELIVERY_FEE} step="1" inputMode="decimal" value={fee} onChange={(event) => setFee(event.target.value)} className="sm:w-44 sm:flex-none" />
              <Button onClick={() => void saveFee()} loading={busy === 'fee'} disabled={Number(fee) === Number(order.deliveryFee)} className="shrink-0">
                {a('Save fee')}
              </Button>
            </div>
          </Field>
        </div>
      )}

      {(order.status === 'CONFIRMED' || order.status === 'COMPLETED') && <OrderMoney key={`${order.id}-${order.updatedAt}`} order={order} />}
    </Modal>
  )
}

// Payments and returns of a confirmed or completed order.
function OrderMoney({ order }: { order: AdminOrder }) {
  const a = useT()
  const dues = useApi<Dues & { payable: string }>(`/payments/dues?orderId=${order.id}`)
  const returns = useApi<ProductReturn[]>(`/returns?orderId=${order.id}&limit=100`)
  const [paying, setPaying] = useState(false)
  const [returning, setReturning] = useState(false)
  const [openReturn, setOpenReturn] = useState<ProductReturn | null>(null)
  const [version, setVersion] = useState(0)
  const refresh = () => {
    dues.reload()
    returns.reload()
    setVersion((value) => value + 1)
  }
  const owed = Number(dues.data?.owed ?? 0)

  return (
    <div className="mt-4 rounded-xl border border-stone-200 p-3.5 sm:mt-5 sm:rounded-md sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-stone-400">{a('Payments')}</p>
        {dues.data && (
          <span className={owed > 0 ? 'text-sm font-semibold text-red-700' : 'text-sm font-semibold text-emerald-700'}>
            {owed > 0 ? a('Still owed: {amount}', { amount: tmt(owed) }) : owed < 0 ? a('Overpaid by {amount}', { amount: tmt(-owed) }) : a('Paid in full')}
          </span>
        )}
      </div>
      <PaymentsList query={`orderId=${order.id}`} version={version} onChanged={refresh} />
      <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:justify-end">
        {order.status === 'COMPLETED' && (
          <Button icon="refill" onClick={() => setReturning(true)}>
            {a('Return items')}
          </Button>
        )}
        <Button variant="primary" onClick={() => setPaying(true)} disabled={!dues.data || Number(dues.data.payable) <= 0}>
          {a('Record payment')}
        </Button>
      </div>

      {returns.data && returns.data.length > 0 && (
        <>
          <p className="mb-2 mt-4 text-xs font-medium uppercase tracking-wider text-stone-400">{a('Returns')}</p>
          <ul className="flex flex-col gap-2">
            {returns.data.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setOpenReturn(item)} className="flex w-full items-center justify-between gap-3 rounded-lg border border-stone-200/80 px-3 py-2.5 text-left active:bg-stone-50">
                  <span className="text-sm font-medium">
                    {item.code} · {tmt(item.total)}
                  </span>
                  <ReturnStatusBadge status={item.status} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <PaymentModal
        open={paying}
        title={a('Payment for order #{id}', { id: order.id })}
        description={order.fullName}
        target={{ orderId: order.id }}
        shopId={order.shopId}
        suggested={dues.data?.payable}
        onClose={() => setPaying(false)}
        onDone={refresh}
      />
      <ReturnModal open={returning} source={{ orderId: order.id }} shopId={order.shopId} onClose={() => setReturning(false)} onDone={refresh} />
      <ReturnDetail
        productReturn={openReturn}
        onClose={() => setOpenReturn(null)}
        onChanged={(updated) => {
          setOpenReturn(updated)
          refresh()
        }}
      />
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-stone-600">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
