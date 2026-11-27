import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { api } from '../lib/api'
import type { OrderStatus } from '../lib/types'
import { dateTime, ORDER_STATUS, tmt } from './format'
import type { AdminOrder } from './types'
import { Badge, Button, errorText, Field, Input, Modal, useUi } from './ui'

const MIN_DELIVERY_FEE = 20

export function OrderModal({ order, onClose, onChanged }: { order: AdminOrder | null; onClose: () => void; onChanged: (order: AdminOrder) => void }) {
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
        title: `Cancel order #${order.id}?`,
        message: 'The perfume is returned to stock. A cancelled order cannot be reopened.',
        confirmLabel: 'Cancel order',
        danger: true,
      })
      if (!ok) return
    }
    setBusy(status)
    try {
      const updated = await api<AdminOrder>(`/orders/${order.id}/status`, { method: 'PATCH', body: { status } })
      onChanged(updated)
      toast(`Order #${order.id} is now ${ORDER_STATUS[status].label.toLowerCase()}.`)
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  const saveFee = async () => {
    const value = Number(fee)
    if (!Number.isFinite(value) || value < MIN_DELIVERY_FEE) return toast(`The delivery fee is at least ${MIN_DELIVERY_FEE} TMT.`, 'error')
    setBusy('fee')
    try {
      const updated = await api<AdminOrder>(`/orders/${order.id}/delivery-fee`, { method: 'PATCH', body: { deliveryFee: value } })
      onChanged(updated)
      toast('Delivery fee saved.')
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  const copyForCourier = async () => {
    const lines = [
      `Order #${order.id} (${isDelivery ? 'Delivery' : 'Boutique pickup'})`,
      `Customer: ${order.fullName}`,
      `Phone: ${order.phone}`,
      ...(order.address ? [`Address: ${order.address}`] : []),
      ...(order.note ? [`Note: ${order.note}`] : []),
      '',
      'Items:',
      ...order.items.map((item) => `- ${item.productName}${item.brand ? ` (${item.brand})` : ''} · ${item.ml} ml × ${item.quantity} = ${tmt(item.lineTotal)}`),
      ...(order.giftPackageName
        ? [
            `Gift: ${order.giftPackageName}${order.giftRecipient ? ` (for ${order.giftRecipient})` : ''}${Number(order.giftFee) > 0 ? ` — ${tmt(order.giftFee)}` : ''}`,
            ...(order.giftMessage ? [`Card: "${order.giftMessage}"`] : []),
          ]
        : []),
      ...(isDelivery ? [`Delivery fee: ${tmt(order.deliveryFee)}`] : []),
      `Total: ${tmt(order.total)}`,
    ]
    const text = lines.join('\n')
    try {
      await navigator.clipboard.writeText(text)
      toast('Order summary copied for courier.')
    } catch {
      toast('Could not access clipboard.', 'error')
    }
  }

  return (
    <Modal
      open
      wide
      title={`Order #${order.id}`}
      description={`${dateTime(order.createdAt)} · ${isDelivery ? 'Delivery' : 'Boutique pickup'}`}
      onClose={onClose}
      footer={
        finished ? (
          <Button onClick={onClose}>Close</Button>
        ) : (
          <>
            <Button variant="danger" loading={busy === 'CANCELLED'} onClick={() => void setStatus('CANCELLED')}>
              Cancel order
            </Button>
            {order.status === 'PENDING' ? (
              <Button variant="primary" icon="check" loading={busy === 'CONFIRMED'} onClick={() => void setStatus('CONFIRMED')}>
                Confirm order
              </Button>
            ) : (
              <Button variant="primary" icon="check" loading={busy === 'COMPLETED'} onClick={() => void setStatus('COMPLETED')}>
                Mark as completed
              </Button>
            )}
          </>
        )
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge>
          {order.status === 'PENDING' && <span className="text-[13px] text-stone-500">Call the customer to confirm the order and the delivery fee.</span>}
        </div>
        <Button type="button" size="sm" onClick={() => void copyForCourier()}>
          Copy for courier
        </Button>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-5">
        <div className="rounded-xl border border-stone-200 p-3.5 sm:rounded-md sm:p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-stone-400">Customer</p>
          <p className="font-medium text-stone-900">{order.fullName}</p>
          <a href={`tel:${order.phone.replace(/\s/g, '')}`} className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-100">
            <Icon name="phone" size={15} />
            {order.phone}
          </a>
          {order.address && <p className="mt-2.5 text-sm text-stone-600">{order.address}</p>}
          {order.note && <p className="mt-2 rounded-lg bg-stone-50 px-3 py-2 text-[13px] text-stone-600">“{order.note}”</p>}
          {!order.userId && <p className="mt-2 text-xs text-stone-400">Guest checkout</p>}
        </div>
        {order.giftPackageName ? (
          <div className="rounded-xl border border-brand-100 bg-brand-50 p-3.5 sm:rounded-md sm:p-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-brand-700">Gift wrapping</p>
            <p className="font-medium">{order.giftPackageName}</p>
            {order.giftRecipient && <p className="mt-1 text-stone-700">Label: “for {order.giftRecipient}”</p>}
            {order.giftMessage && <p className="mt-2 whitespace-pre-line rounded bg-white/70 px-3 py-2 text-[13px] text-stone-700">{order.giftMessage}</p>}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-stone-200 p-3.5 text-[13px] text-stone-500 sm:rounded-md sm:p-4">No gift wrapping.</div>
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-stone-200 sm:mt-5 sm:rounded-md">
        {/* Mobile items list */}
        <ul className="divide-y divide-stone-100 sm:hidden">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 px-3.5 py-3">
              <div className="min-w-0">
                <p className="font-medium text-stone-900">{item.productName}</p>
                {item.brand && <p className="text-xs text-stone-500">{item.brand}</p>}
                <p className="mt-0.5 text-xs text-stone-500">
                  {item.ml} ml × {item.quantity}
                </p>
              </div>
              <span className="shrink-0 text-sm font-medium text-stone-900">{tmt(item.lineTotal)}</span>
            </li>
          ))}
        </ul>

        {/* Desktop items table */}
        <table className="hidden w-full text-left sm:table">
          <thead className="bg-stone-50 text-xs text-stone-500">
            <tr>
              <th className="px-4 py-2 font-medium">Fragrance</th>
              <th className="px-4 py-2 font-medium">Size</th>
              <th className="px-4 py-2 text-right font-medium">Qty</th>
              <th className="px-4 py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-2.5">
                  <span className="font-medium">{item.productName}</span>
                  {item.brand && <span className="block text-xs text-stone-500">{item.brand}</span>}
                </td>
                <td className="px-4 py-2.5 text-stone-600">{item.ml} ml</td>
                <td className="px-4 py-2.5 text-right">{item.quantity}</td>
                <td className="px-4 py-2.5 text-right">{tmt(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="space-y-1 border-t border-stone-200 bg-stone-50 px-3.5 py-3 text-[13px] sm:px-4">
          <Row label="Fragrances" value={tmt(order.itemsTotal)} />
          {Number(order.giftFee) > 0 && <Row label="Gift wrapping" value={tmt(order.giftFee)} />}
          <Row label={isDelivery ? 'Delivery' : 'Pickup'} value={isDelivery ? tmt(order.deliveryFee) : 'Free'} />
          <div className="flex justify-between pt-1 text-sm font-semibold">
            <dt>Total</dt>
            <dd>{tmt(order.total)}</dd>
          </div>
        </dl>
      </div>

      {isDelivery && !finished && (
        <div className="mt-4 sm:mt-5">
          <Field label="Delivery fee (TMT)" htmlFor="fee" hint={`Agreed on the phone; at least ${MIN_DELIVERY_FEE} TMT.`}>
            <div className="flex items-center gap-2">
              <Input id="fee" type="number" min={MIN_DELIVERY_FEE} step="1" inputMode="decimal" value={fee} onChange={(event) => setFee(event.target.value)} className="sm:w-44 sm:flex-none" />
              <Button onClick={() => void saveFee()} loading={busy === 'fee'} disabled={Number(fee) === Number(order.deliveryFee)} className="shrink-0">
                Save fee
              </Button>
            </div>
          </Field>
        </div>
      )}
    </Modal>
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
