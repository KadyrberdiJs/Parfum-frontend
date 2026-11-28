import { useState } from 'react'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { useAuth } from '../../state/auth'
import { dateTime, LOW_STOCK_ML, ORDER_STATUS, tmt } from '../format'
import { OrderModal } from '../OrderModal'
import type { AdminOrder, AdminProduct, StockMovement } from '../types'
import type { AdminKey } from '../i18n'
import { Badge, Button, Card, EmptyState, errorText, ErrorNote, Field, Input, Loading, Modal, PageHeader, useApi, useUi } from '../ui'
import { useT } from '../i18n'

export function DashboardPage() {
  const a = useT()
  const { user } = useAuth()
  const { toast } = useUi()
  const orders = useApi<AdminOrder[]>('/orders/manage?limit=100')
  const products = useApi<AdminProduct[]>('/products/manage?limit=100')
  const [openOrder, setOpenOrder] = useState<AdminOrder | null>(null)
  const [refillTarget, setRefillTarget] = useState<AdminProduct | null>(null)
  const [refillMl, setRefillMl] = useState('100')
  const [refillNote, setRefillNote] = useState('')
  const [refilling, setRefilling] = useState(false)

  const submitRefill = async () => {
    if (!refillTarget) return
    const ml = Number(refillMl)
    if (!Number.isInteger(ml) || ml <= 0) return toast(a('Enter whole millilitres.'), 'error')
    if (!refillNote.trim()) return toast(a('Add a short note.'), 'error')
    setRefilling(true)
    try {
      const movement = await api<StockMovement>(`/products/${refillTarget.id}/stock-movements`, {
        method: 'POST',
        body: { type: 'REFILL', deltaMl: ml, note: refillNote.trim() },
      })
      products.setData((list) => list?.map((item) => (item.id === refillTarget.id ? { ...item, stockMl: movement.balanceMl } : item)) ?? null)
      toast(`${refillTarget.name} stock is now ${movement.balanceMl} ml.`)
      setRefillTarget(null)
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setRefilling(false)
    }
  }

  if (orders.error || products.error) return <ErrorNote message={orders.error ?? products.error ?? ''} onRetry={() => { orders.reload(); products.reload() }} />
  if (!orders.data || !products.data) return <Loading />

  const pending = orders.data.filter((order) => order.status === 'PENDING')
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const thisMonth = orders.data.filter((order) => order.status !== 'CANCELLED' && new Date(order.createdAt) >= monthStart)
  const revenue = thisMonth.reduce((sum, order) => sum + Number(order.total), 0)
  const active = products.data.filter((product) => product.isActive)
  const lowStock = active.filter((product) => product.stockMl < LOW_STOCK_ML).sort((a, b) => a.stockMl - b.stockMl)
  const recent = orders.data.slice(0, 6)

  const stats = [
    { label: a('Orders to confirm'), value: String(pending.length), hint: pending.length ? a('Call these customers') : a('All caught up'), to: '/admin/orders?status=PENDING' },
    { label: a('Sales this month'), value: tmt(revenue), hint: a('{n} {n|order|orders}, excluding cancelled', { n: thisMonth.length }), to: '/admin/orders' },
    { label: a('Fragrances on sale'), value: String(active.length), hint: a('{n} hidden', { n: products.data.length - active.length }), to: '/admin/products' },
    { label: a('Running low'), value: String(lowStock.length), hint: a('Under {ml} ml left', { ml: LOW_STOCK_ML }), to: '/admin/products?stock=low' },
  ]

  return (
    <>
      <PageHeader title={a(greeting(), { name: user?.fullName.split(' ')[0] ?? '' })} description={a('What needs your attention in the shop today.')} />
      <div className="mb-5 grid grid-cols-2 gap-2.5 sm:mb-6 sm:gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="rounded-xl border border-stone-200/90 bg-white p-3.5 transition-colors hover:border-stone-300 active:bg-stone-50 sm:rounded-lg sm:p-4">
            <p className="text-xs text-stone-500 sm:text-[13px]">{stat.label}</p>
            <p className="mt-1 truncate text-xl font-semibold tracking-tight sm:text-2xl">{stat.value}</p>
            <p className="mt-1 line-clamp-2 text-xs text-stone-500">{stat.hint}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        <Card title={a('Latest orders')} className="lg:col-span-2" padded={false} actions={<Link to="/admin/orders" className="text-[13px] font-medium text-brand-700 hover:underline">{a('View all')}</Link>}>
          {recent.length === 0 ? (
            <EmptyState title={a('No orders yet')} description={a('New orders from the website appear here.')} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {recent.map((order) => (
                <li key={order.id}>
                  <button
                    onClick={() => setOpenOrder(order)}
                    className="flex w-full flex-col gap-1.5 px-4 py-3.5 text-left transition-colors hover:bg-stone-50 active:bg-stone-50 sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-3"
                  >
                    <div className="flex min-w-0 items-baseline justify-between gap-2 sm:contents">
                      <span className="flex min-w-0 items-baseline gap-2 sm:contents">
                        <span className="shrink-0 text-[13px] font-medium text-stone-500 sm:w-14 sm:font-normal">#{order.id}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-stone-900">{order.fullName}</span>
                          <span className="hidden text-xs text-stone-500 sm:block">
                            {dateTime(order.createdAt)} · {a('{n} {n|item|items}', { n: order.items.length })}
                            {order.giftPackageName ? ` · ${a('Gift')}` : ''}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-stone-900 sm:font-normal">{tmt(order.total)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:contents">
                      <span className="truncate text-xs text-stone-500 sm:hidden">
                        {dateTime(order.createdAt)} · {a('{n} {n|item|items}', { n: order.items.length })}
                        {order.giftPackageName ? ` · ${a('Gift')}` : ''}
                      </span>
                      <Badge tone={ORDER_STATUS[order.status].tone}>{a(ORDER_STATUS[order.status].label)}</Badge>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={a('Running low')} description={a('Refill these before they sell out.')} padded={false}>
          {lowStock.length === 0 ? (
            <EmptyState title={a('Stock looks healthy')} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {lowStock.slice(0, 8).map((product) => (
                <li key={product.id} className="flex items-center gap-2 px-4 py-3 sm:px-5">
                  <Link to={`/admin/products/${product.id}`} className="min-w-0 flex-1 hover:underline">
                    <span className="block truncate font-medium text-stone-900">{product.name}</span>
                    <span className="block truncate text-xs text-stone-500">{product.brand}</span>
                  </Link>
                  <Badge tone={product.stockMl === 0 ? 'red' : 'amber'}>{product.stockMl} ml</Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRefillMl('100')
                      setRefillNote(a('New bottle arrived'))
                      setRefillTarget(product)
                    }}
                  >
                    {a('+ Refill')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <OrderModal
        order={openOrder}
        onClose={() => setOpenOrder(null)}
        onChanged={(updated) => {
          setOpenOrder(updated)
          orders.setData((list) => list?.map((item) => (item.id === updated.id ? updated : item)) ?? null)
        }}
      />
      <Modal
        open={!!refillTarget}
        title={refillTarget ? a('Refill {name}', { name: refillTarget.name }) : ''}
        description={refillTarget ? a('Current stock: {ml} ml', { ml: refillTarget.stockMl }) : undefined}
        onClose={() => setRefillTarget(null)}
        footer={
          <>
            <Button onClick={() => setRefillTarget(null)}>{a('Cancel')}</Button>
            <Button variant="primary" loading={refilling} onClick={() => void submitRefill()}>
              {a('Add stock')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label={a('Millilitres to add')} htmlFor="dash-refill-ml">
            <Input id="dash-refill-ml" type="number" min="1" step="1" inputMode="numeric" value={refillMl} onChange={(event) => setRefillMl(event.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {[50, 100, 200].map((preset) => (
              <Button key={preset} type="button" size="sm" onClick={() => setRefillMl(String(preset))}>
                +{preset} ml
              </Button>
            ))}
          </div>
          <Field label={a('Note')} htmlFor="dash-refill-note">
            <Input id="dash-refill-note" maxLength={500} value={refillNote} onChange={(event) => setRefillNote(event.target.value)} />
          </Field>
        </div>
      </Modal>
    </>
  )
}

function greeting(): AdminKey {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning, {name}' : hour < 18 ? 'Good afternoon, {name}' : 'Good evening, {name}'
}
