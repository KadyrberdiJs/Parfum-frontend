import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { useSearchParams } from '../../lib/router'
import type { OrderStatus } from '../../lib/types'
import { dateTime, ORDER_STATUS, tmt } from '../format'
import { OrderModal } from '../OrderModal'
import type { AdminOrder } from '../types'
import type { AdminKey } from '../i18n'
import { Badge, Button, Card, cx, EmptyState, ErrorNote, Input, Loading, PageHeader, errorText, useUi } from '../ui'
import { useT } from '../i18n'

const PAGE = 50
const FILTERS: Array<{ value: OrderStatus | ''; label: AdminKey }> = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'Awaiting call' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export function OrdersPage() {
  const a = useT()
  const { toast } = useUi()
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
    } catch (caught) {
      toast(errorText(caught), 'error')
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
      <PageHeader title={a('Orders')} description={a('Call each new order to confirm it and agree the delivery fee, then mark it completed once delivered or collected.')} actions={<Button onClick={() => setVersion((value) => value + 1)}>{a('Refresh')}</Button>} />
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-stone-200/70 p-1 sm:rounded-lg" role="tablist" aria-label={a('Filter by status')}>
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              role="tab"
              aria-selected={status === filter.value}
              onClick={() => setParams({ status: filter.value || null })}
              className={cx('h-9 shrink-0 rounded-lg px-3 text-[13px] whitespace-nowrap sm:h-8 sm:rounded-md', status === filter.value ? 'bg-white font-medium text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900')}
            >
              {a(filter.label)}
            </button>
          ))}
        </div>
        <Input type="search" placeholder={a('Search name, phone or #number')} value={search} onChange={(event) => setSearch(event.target.value)} className="w-full sm:w-72" aria-label={a('Search orders')} />
      </div>

      {error && <ErrorNote message={error} onRetry={() => setVersion((value) => value + 1)} />}
      {!orders && !error && <Loading />}
      {orders && (
        <Card padded={false}>
          {shown.length === 0 ? (
            <EmptyState title={search ? a('No order matches your search') : a('No orders here yet')} description={status === 'PENDING' ? a('New orders from the website appear here until you confirm them.') : undefined} />
          ) : (
            <>
              {/* Mobile list */}
              <ul className="divide-y divide-stone-100 md:hidden">
                {shown.map((order) => {
                  const count = order.items.reduce((sum, item) => sum + item.quantity, 0)
                  return (
                    <li key={order.id}>
                      <button
                        type="button"
                        onClick={() => setOpen(order)}
                        className="flex w-full flex-col gap-1.5 px-4 py-3.5 text-left active:bg-stone-50"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="flex min-w-0 items-baseline gap-2">
                            <span className="shrink-0 text-xs font-medium text-stone-500">#{order.id}</span>
                            <span className="truncate font-medium text-stone-900">{order.fullName}</span>
                          </span>
                          <span className="shrink-0 text-sm font-semibold text-stone-900">{tmt(order.total)}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                          <span>{order.phone}</span>
                          <span>·</span>
                          <span>{order.fulfillmentType === 'DELIVERY' ? a('Delivery') : a('Pickup')}</span>
                          <span>·</span>
                          <span>{a('{n} {n|item|items}', { n: count })}</span>
                          {order.giftPackageName && <Badge tone="brand">{a('Gift')}</Badge>}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-xs text-stone-400">{dateTime(order.createdAt)}</span>
                          <Badge tone={ORDER_STATUS[order.status].tone}>{a(ORDER_STATUS[order.status].label)}</Badge>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[720px] text-left">
                  <thead className="border-b border-stone-200 text-xs text-stone-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">{a('Order')}</th>
                      <th className="px-5 py-3 font-medium">{a('Customer')}</th>
                      <th className="px-5 py-3 font-medium">{a('Receive')}</th>
                      <th className="px-5 py-3 font-medium">{a('Items')}</th>
                      <th className="px-5 py-3 text-right font-medium">{a('Total')}</th>
                      <th className="px-5 py-3 font-medium">{a('Status')}</th>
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
                        <td className="px-5 py-3 text-stone-600">{order.fulfillmentType === 'DELIVERY' ? a('Delivery') : a('Pickup')}</td>
                        <td className="px-5 py-3 text-stone-600">
                          {order.items.reduce((sum, item) => sum + item.quantity, 0)}
                          {order.giftPackageName && (
                            <span className="ml-2">
                              <Badge tone="brand">{a('Gift')}</Badge>
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">{tmt(order.total)}</td>
                        <td className="px-5 py-3">
                          <Badge tone={ORDER_STATUS[order.status].tone}>{a(ORDER_STATUS[order.status].label)}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {hasMore && (
            <div className="border-t border-stone-100 p-3 text-center">
              <Button size="sm" onClick={() => void loadMore()} loading={loadingMore}>
                {a('Load more')}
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
