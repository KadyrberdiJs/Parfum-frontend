import { useState } from 'react'
import { Link } from '../../lib/router'
import { useAuth } from '../../state/auth'
import { dateTime, LOW_STOCK_ML, ORDER_STATUS, tmt } from '../format'
import { OrderModal } from '../OrderModal'
import type { AdminOrder, AdminProduct } from '../types'
import { Badge, Card, EmptyState, ErrorNote, Loading, PageHeader, useApi } from '../ui'

export function DashboardPage() {
  const { user } = useAuth()
  const orders = useApi<AdminOrder[]>('/orders/manage?limit=100')
  const products = useApi<AdminProduct[]>('/products/manage?limit=100')
  const [openOrder, setOpenOrder] = useState<AdminOrder | null>(null)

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
    { label: 'Orders to confirm', value: String(pending.length), hint: pending.length ? 'Call these customers' : 'All caught up', to: '/admin/orders?status=PENDING' },
    { label: 'Sales this month', value: tmt(revenue), hint: `${thisMonth.length} orders, excluding cancelled`, to: '/admin/orders' },
    { label: 'Fragrances on sale', value: String(active.length), hint: `${products.data.length - active.length} hidden`, to: '/admin/products' },
    { label: 'Running low', value: String(lowStock.length), hint: `Under ${LOW_STOCK_ML} ml left`, to: '/admin/products?stock=low' },
  ]

  return (
    <>
      <PageHeader title={`Good ${greeting()}, ${user?.fullName.split(' ')[0] ?? ''}`} description="What needs your attention in the shop today." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="rounded-lg border border-stone-200 bg-white p-4 transition-colors hover:border-stone-300">
            <p className="text-[13px] text-stone-500">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{stat.value}</p>
            <p className="mt-1 text-xs text-stone-500">{stat.hint}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Latest orders" className="lg:col-span-2" padded={false} actions={<Link to="/admin/orders" className="text-[13px] text-brand-700 hover:underline">View all</Link>}>
          {recent.length === 0 ? (
            <EmptyState title="No orders yet" description="New orders from the website appear here." />
          ) : (
            <ul className="divide-y divide-stone-100">
              {recent.map((order) => (
                <li key={order.id}>
                  <button onClick={() => setOpenOrder(order)} className="flex w-full items-center gap-4 px-5 py-3 text-left hover:bg-stone-50">
                    <span className="w-14 text-[13px] text-stone-500">#{order.id}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{order.fullName}</span>
                      <span className="block text-xs text-stone-500">
                        {dateTime(order.createdAt)} · {order.items.length} item{order.items.length === 1 ? '' : 's'}
                        {order.giftPackageName ? ' · Gift' : ''}
                      </span>
                    </span>
                    <span className="hidden text-sm sm:block">{tmt(order.total)}</span>
                    <Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Running low" description="Refill these before they sell out." padded={false}>
          {lowStock.length === 0 ? (
            <EmptyState title="Stock looks healthy" />
          ) : (
            <ul className="divide-y divide-stone-100">
              {lowStock.slice(0, 8).map((product) => (
                <li key={product.id}>
                  <Link to={`/admin/products/${product.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-stone-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{product.name}</span>
                      <span className="block text-xs text-stone-500">{product.brand}</span>
                    </span>
                    <Badge tone={product.stockMl === 0 ? 'red' : 'amber'}>{product.stockMl} ml</Badge>
                  </Link>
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
    </>
  )
}

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
}
