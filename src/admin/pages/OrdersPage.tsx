import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { useSearchParams } from '../../lib/router'
import type { OrderStatus } from '../../lib/types'
import { dateTime, ORDER_STATUS, tmt } from '../format'
import { OrderModal } from '../OrderModal'
import type { AdminOrder } from '../types'
import { Badge, Button, Card, cx, EmptyState, ErrorNote, Input, Loading, PageHeader, errorText } from '../ui'

const PAGE = 50
const FILTERS: Array<{ value: OrderStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'Awaiting call' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export function OrdersPage() {
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as OrderStatus | ''
  const [orders, setOrders] = useState<AdminOrder[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<AdminOrder | null>(null)
  const [version, setVersion] = useState(0)

  const query = (pageNumber: number) => `/orders/manage?limit=${PAGE}&page=${pageNumber}${status ? `&status=${status}` : ''}`

  useEffect(() => {
    const controller = new AbortController()
    setOrders(null)
    setError(null)
    setPage(1)
    api<AdminOrder[]>(query(1), { signal: controller.signal })
      .then((list) => {
        setOrders(list)
        setHasMore(list.length === PAGE)
      })
      .catch((caught: unknown) => !controller.signal.aborted && setError(errorText(caught)))
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, version])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const next = await api<AdminOrder[]>(query(page + 1))
      setOrders((current) => [...(current ?? []), ...next])
      setHasMore(next.length === PAGE)
      setPage(page + 1)
    } finally {
      setLoadingMore(false)
    }
  }

  const term = search.trim().toLowerCase().replace(/^#/, '')
  const shown = (orders ?? []).filter(
    (order) => !term || String(order.id) === term || order.fullName.toLowerCase().includes(term) || order.phone.replace(/\s/g, '').includes(term.replace(/\s/g, '')),
  )

  return (
    <>
      <PageHeader title="Orders" description="Call each new order to confirm it and agree the delivery fee, then mark it completed once delivered or collected." actions={<Button onClick={() => setVersion((value) => value + 1)}>Refresh</Button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-stone-100 p-1" role="tablist" aria-label="Filter by status">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              role="tab"
              aria-selected={status === filter.value}
              onClick={() => setParams({ status: filter.value || null })}
              className={cx('h-8 rounded-md px-3 text-[13px]', status === filter.value ? 'bg-white font-medium shadow-sm' : 'text-stone-600 hover:text-stone-900')}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <Input type="search" placeholder="Search name, phone or #number" value={search} onChange={(event) => setSearch(event.target.value)} className="w-full sm:w-72" aria-label="Search orders" />
      </div>

      {error && <ErrorNote message={error} onRetry={() => setVersion((value) => value + 1)} />}
      {!orders && !error && <Loading />}
      {orders && (
        <Card padded={false}>
          {shown.length === 0 ? (
            <EmptyState title={search ? 'No order matches your search' : 'No orders here yet'} description={status === 'PENDING' ? 'New orders from the website appear here until you confirm them.' : undefined} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead className="border-b border-stone-200 text-xs text-stone-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Order</th>
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Receive</th>
                    <th className="px-5 py-3 font-medium">Items</th>
                    <th className="px-5 py-3 text-right font-medium">Total</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {shown.map((order) => (
                    <tr key={order.id} onClick={() => setOpen(order)} className="cursor-pointer hover:bg-stone-50">
                      <td className="px-5 py-3">
                        <button className="font-medium text-stone-900 hover:underline" onClick={() => setOpen(order)}>
                          #{order.id}
                        </button>
                        <span className="block text-xs text-stone-500">{dateTime(order.createdAt)}</span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="block font-medium">{order.fullName}</span>
                        <span className="block text-xs text-stone-500">{order.phone}</span>
                      </td>
                      <td className="px-5 py-3 text-stone-600">{order.fulfillmentType === 'DELIVERY' ? 'Delivery' : 'Pickup'}</td>
                      <td className="px-5 py-3 text-stone-600">
                        {order.items.reduce((sum, item) => sum + item.quantity, 0)}
                        {order.giftPackageName && <span className="ml-2"><Badge tone="brand">Gift</Badge></span>}
                      </td>
                      <td className="px-5 py-3 text-right">{tmt(order.total)}</td>
                      <td className="px-5 py-3">
                        <Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {hasMore && (
            <div className="border-t border-stone-100 p-3 text-center">
              <Button size="sm" onClick={() => void loadMore()} loading={loadingMore}>
                Load more
              </Button>
            </div>
          )}
        </Card>
      )}
      <OrderModal
        order={open}
        onClose={() => setOpen(null)}
        onChanged={(updated) => {
          setOpen(updated)
          setOrders((list) => (list ?? []).map((item) => (item.id === updated.id ? updated : item)).filter((item) => !status || item.status === status || item.id === updated.id))
        }}
      />
    </>
  )
}
