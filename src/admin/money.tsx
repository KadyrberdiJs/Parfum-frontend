// Shared pieces for the money screens: shop and register pickers, payments, voids and returns.
import { useEffect, useState, type InputHTMLAttributes } from 'react'
import { api } from '../lib/api'
import { dateTime, RETURN_REASON, tmt } from './format'
import { useT } from './i18n'
import type { CashRegister, Payment, ProductReturn, ReturnableLine, ReturnReason, Shop } from './types'
import { Badge, Button, cx, EmptyState, errorText, Field, Input, Loading, Modal, Select, Textarea, Toggle, useApi, useUi } from './ui'

// ───────────── Shop and register choice

// A shop admin has one shop; a super admin picks one when there are several.
export function useShopChoice() {
  const shops = useApi<Shop[]>('/shops/manage?limit=100')
  const [shopId, setShopId] = useState('')
  useEffect(() => {
    if (!shopId && shops.data?.length) setShopId(String(shops.data[0].id))
  }, [shops.data, shopId])
  return { shops: shops.data ?? [], shopId, setShopId, hasChoice: (shops.data?.length ?? 0) > 1 }
}

export function ShopSelect({ choice, id = 'shop-choice' }: { choice: ReturnType<typeof useShopChoice>; id?: string }) {
  const a = useT()
  if (!choice.hasChoice) return null
  return (
    <Field label={a('Shop')} htmlFor={id}>
      <Select id={id} value={choice.shopId} onChange={(event) => choice.setShopId(event.target.value)}>
        {choice.shops.map((shop) => (
          <option key={shop.id} value={shop.id}>
            {shop.name}
          </option>
        ))}
      </Select>
    </Field>
  )
}

export function useRegisters(shopId?: number | string | null) {
  const registers = useApi<CashRegister[]>('/cash-registers')
  const list = (registers.data ?? []).filter((register) => !shopId || register.shopId === Number(shopId))
  return { ...registers, list }
}

export function RegisterSelect({ registers, value, onChange, id = 'register' }: { registers: CashRegister[]; value: string; onChange: (value: string) => void; id?: string }) {
  const a = useT()
  return (
    <Field label={a('Cash register')} htmlFor={id} hint={registers.length === 0 ? a('Add a cash register first (Money › Cash).') : undefined}>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{a('Choose…')}</option>
        {registers.map((register) => (
          <option key={register.id} value={register.id}>
            {register.name} · {tmt(register.balance)}
          </option>
        ))}
      </Select>
    </Field>
  )
}

export function MoneyInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <Input type="number" inputMode="decimal" step="0.01" min="0" {...props} />
}

export const isPositiveAmount = (value: string) => value.trim() !== '' && Number(value) > 0

// ───────────── Payments

export type PaymentTarget = { orderId: number } | { invoiceId: number } | { returnId: number }

export function PaymentModal({ open, title, description, target, shopId, suggested, onClose, onDone }: { open: boolean; title: string; description?: string; target: PaymentTarget; shopId: number; suggested?: string; onClose: () => void; onDone: () => void }) {
  const a = useT()
  const { toast } = useUi()
  const registers = useRegisters(shopId)
  const [registerId, setRegisterId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setAmount(suggested && Number(suggested) > 0 ? Number(suggested).toString() : '')
    setNote('')
    registers.reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, suggested])

  useEffect(() => {
    if (!registerId && registers.list.length === 1) setRegisterId(String(registers.list[0].id))
  }, [registers.list, registerId])

  const submit = async () => {
    if (!registerId) return toast(a('Choose a cash register.'), 'error')
    if (!isPositiveAmount(amount)) return toast(a('Enter an amount above zero.'), 'error')
    setBusy(true)
    try {
      await api<Payment>('/payments', { method: 'POST', body: { ...target, cashRegisterId: Number(registerId), amount: Number(amount), note: note.trim() || undefined } })
      toast(a('Payment saved.'))
      onDone()
      onClose()
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{a('Cancel')}</Button>
          <Button variant="primary" loading={busy} onClick={() => void submit()}>
            {a('Save payment')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <RegisterSelect registers={registers.list} value={registerId} onChange={setRegisterId} id="payment-register" />
        <Field label={a('Amount (TMT)')} htmlFor="payment-amount" hint={suggested ? a('Still owed: {amount}', { amount: tmt(suggested) }) : undefined}>
          <MoneyInput id="payment-amount" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label={a('Note (optional)')} htmlFor="payment-note">
          <Input id="payment-note" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

export function VoidModal({ open, title, message, path, onClose, onDone }: { open: boolean; title: string; message: string; path: string; onClose: () => void; onDone: () => void }) {
  const a = useT()
  const { toast } = useUi()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) setReason('')
  }, [open])

  const submit = async () => {
    if (!reason.trim()) return toast(a('Write why it is voided.'), 'error')
    setBusy(true)
    try {
      await api(path, { method: 'POST', body: { reason: reason.trim() } })
      toast(a('Voided.'))
      onDone()
      onClose()
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{a('Keep')}</Button>
          <Button variant="danger" loading={busy} onClick={() => void submit()}>
            {a('Void')}
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-stone-600">{message}</p>
      <Field label={a('Reason')} htmlFor="void-reason">
        <Textarea id="void-reason" rows={2} maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} />
      </Field>
    </Modal>
  )
}

// Live payments of one document, each with a void button.
export function PaymentsList({ query, version, onChanged }: { query: string; version: number; onChanged: () => void }) {
  const a = useT()
  const payments = useApi<Payment[]>(`/payments?${query}&limit=100`)
  const registers = useRegisters()
  const [voiding, setVoiding] = useState<Payment | null>(null)

  useEffect(() => {
    if (version > 0) payments.reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version])

  if (payments.loading && !payments.data) return <Loading />
  const list = payments.data ?? []
  if (list.length === 0) return <p className="text-sm text-stone-500">{a('No payments yet.')}</p>
  const registerName = (id: number) => registers.data?.find((register) => register.id === id)?.name ?? `#${id}`

  return (
    <>
      <ul className="divide-y divide-stone-100 overflow-hidden rounded-lg border border-stone-200/80">
        {list.map((payment) => (
          <li key={payment.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-stone-900">
                {payment.direction === 'IN' ? '+' : '−'}
                {tmt(payment.amount)}
              </p>
              <p className="truncate text-xs text-stone-500">
                {registerName(payment.cashRegisterId)} · {dateTime(payment.createdAt)}
                {payment.note ? ` · ${payment.note}` : ''}
              </p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setVoiding(payment)}>
              {a('Void')}
            </Button>
          </li>
        ))}
      </ul>
      <VoidModal
        open={!!voiding}
        title={a('Void payment of {amount}?', { amount: voiding ? tmt(voiding.amount) : '' })}
        message={a('The money goes back the way it came and the document is owed again. The payment stays in the history as voided.')}
        path={`/payments/${voiding?.id}/void`}
        onClose={() => setVoiding(null)}
        onDone={() => {
          payments.reload()
          onChanged()
        }}
      />
    </>
  )
}

// ───────────── Returns

export type ReturnSource = { orderId: number } | { invoiceId: number }

const REASONS: ReturnReason[] = ['NOT_FIT', 'DEFECT', 'OUR_MISTAKE', 'OTHER']

export function ReturnModal({ open, source, shopId, onClose, onDone }: { open: boolean; source: ReturnSource; shopId: number; onClose: () => void; onDone: (created: ProductReturn) => void }) {
  const a = useT()
  const { toast } = useUi()
  const isCustomer = 'orderId' in source
  const path = isCustomer ? `/orders/${source.orderId}/returnable` : `/invoices/${source.invoiceId}/returnable`
  const lines = useApi<ReturnableLine[]>(open ? path : null)
  const registers = useRegisters(shopId)
  const [quantities, setQuantities] = useState<Record<number, string>>({})
  const [damaged, setDamaged] = useState<Record<number, boolean>>({})
  const [reason, setReason] = useState<ReturnReason>('NOT_FIT')
  const [refund, setRefund] = useState(false)
  const [registerId, setRegisterId] = useState('')
  const [refundAmount, setRefundAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setQuantities({})
    setDamaged({})
    setReason(isCustomer ? 'NOT_FIT' : 'DEFECT')
    setRefund(false)
    setRefundAmount('')
    setNote('')
  }, [open, isCustomer])

  useEffect(() => {
    if (!registerId && registers.list.length === 1) setRegisterId(String(registers.list[0].id))
  }, [registers.list, registerId])

  const chosen = (lines.data ?? []).filter((line) => Number(quantities[line.lineId]) > 0)
  const estimate = chosen.reduce((sum, line) => sum + (Number(line.lineAmount) * Number(quantities[line.lineId])) / line.quantity, 0)
  const unit = isCustomer ? a('bottles') : 'ml'

  const submit = async () => {
    if (chosen.length === 0) return toast(a('Enter how much comes back on at least one line.'), 'error')
    const tooMany = chosen.find((line) => Number(quantities[line.lineId]) > line.returnableQuantity)
    if (tooMany) return toast(a('{name}: at most {n} can come back.', { name: tooMany.productName, n: tooMany.returnableQuantity }), 'error')
    if (refund && (!registerId || !isPositiveAmount(refundAmount))) return toast(a('Choose a register and the amount to give back.'), 'error')
    setBusy(true)
    try {
      const created = await api<ProductReturn>('/returns', {
        method: 'POST',
        body: {
          ...source,
          reason,
          note: note.trim() || undefined,
          lines: chosen.map((line) => ({
            ...(isCustomer ? { orderItemId: line.lineId, restock: !damaged[line.lineId] } : { invoiceItemId: line.lineId }),
            quantity: Number(quantities[line.lineId]),
          })),
          refund: refund ? { cashRegisterId: Number(registerId), amount: Number(refundAmount) } : undefined,
        },
      })
      toast(a('Return {code} saved.', { code: created.code }))
      onDone(created)
      onClose()
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      wide
      title={isCustomer ? a('Customer return') : a('Return to supplier')}
      description={isCustomer ? a('The perfume goes back on the shelf unless you mark it damaged.') : a('The millilitres leave the shelf and the supplier owes us their value.')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{a('Cancel')}</Button>
          <Button variant="primary" loading={busy} onClick={() => void submit()}>
            {a('Save return')}
          </Button>
        </>
      }
    >
      {lines.loading && <Loading />}
      {lines.error && <p className="text-sm text-red-700">{lines.error}</p>}
      {lines.data && lines.data.every((line) => line.returnableQuantity === 0) && <EmptyState title={a('Everything has already come back.')} />}
      {lines.data && lines.data.some((line) => line.returnableQuantity > 0) && (
        <div className="flex flex-col gap-5">
          <ul className="flex flex-col gap-2">
            {lines.data.map((line) => (
              <li key={line.lineId} className={cx('rounded-lg border px-3 py-3', line.returnableQuantity === 0 ? 'border-stone-100 bg-stone-50 opacity-60' : 'border-stone-200')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-stone-900">{line.productName}</p>
                    <p className="text-xs text-stone-500">
                      {a('{n} {unit} bought for {amount}', { n: line.quantity, unit, amount: tmt(line.lineAmount) })}
                      {line.returnedQuantity > 0 && ` · ${a('{n} already back', { n: line.returnedQuantity })}`}
                    </p>
                  </div>
                  <div className="w-24 flex-none">
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={line.returnableQuantity}
                      placeholder="0"
                      aria-label={a('Quantity back')}
                      disabled={line.returnableQuantity === 0}
                      value={quantities[line.lineId] ?? ''}
                      onChange={(event) => setQuantities({ ...quantities, [line.lineId]: event.target.value })}
                    />
                  </div>
                </div>
                {isCustomer && Number(quantities[line.lineId]) > 0 && (
                  <div className="mt-2.5">
                    <Toggle checked={!!damaged[line.lineId]} onChange={(value) => setDamaged({ ...damaged, [line.lineId]: value })} label={a('Damaged — keep off the shelf')} />
                  </div>
                )}
              </li>
            ))}
          </ul>

          <Field label={a('Reason')} htmlFor="return-reason">
            <Select id="return-reason" value={reason} onChange={(event) => setReason(event.target.value as ReturnReason)}>
              {REASONS.map((value) => (
                <option key={value} value={value}>
                  {a(RETURN_REASON[value])}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={a('Note (optional)')} htmlFor="return-note">
            <Input id="return-note" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>

          <div className="rounded-lg bg-stone-50 px-3 py-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-stone-600">{a('Return value (about)')}</span>
              <span className="font-semibold text-stone-900">{tmt(estimate.toFixed(2))}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Toggle checked={refund} onChange={setRefund} label={isCustomer ? a('Give money back now') : a('Supplier pays money back now')} description={a('Only money paid beyond the reduced total can be given back.')} />
            {refund && (
              <div className="grid gap-3 sm:grid-cols-2">
                <RegisterSelect registers={registers.list} value={registerId} onChange={setRegisterId} id="refund-register" />
                <Field label={a('Amount (TMT)')} htmlFor="refund-amount">
                  <MoneyInput id="refund-amount" value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} />
                </Field>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

export function ReturnStatusBadge({ status }: { status: ProductReturn['status'] }) {
  const a = useT()
  return status === 'POSTED' ? <Badge tone="green">{a('Posted')}</Badge> : <Badge>{a('Cancelled')}</Badge>
}

// Two numbers side by side: label above, value below. Wraps to a 2-column grid on phones.
export function Stat({ label, value, tone }: { label: string; value: string; tone?: 'red' | 'green' }) {
  return (
    <div className="min-w-0 rounded-xl border border-stone-200/90 bg-white px-4 py-3 sm:rounded-lg">
      <p className="truncate text-xs text-stone-500">{label}</p>
      <p className={cx('mt-0.5 truncate text-lg font-semibold', tone === 'red' ? 'text-red-700' : tone === 'green' ? 'text-emerald-700' : 'text-stone-900')}>{value}</p>
    </div>
  )
}
