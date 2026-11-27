import { useEffect, useState } from 'react'
import { RefillBottle } from '../../components/RefillBottle'
import { api } from '../../lib/api'
import { Link, useRouter, useSearchParams } from '../../lib/router'
import { LOW_STOCK_ML, tmt } from '../format'
import type { AdminProduct } from '../types'
import { Badge, Button, Card, cx, EmptyState, errorText, ErrorNote, Input, Loading, PageHeader, useUi } from '../ui'

const PAGE = 50
const FILTERS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'On sale' },
  { value: 'hidden', label: 'Hidden' },
  { value: 'low', label: 'Running low' },
]

export function ProductsPage() {
  const { navigate } = useRouter()
  const { toast } = useUi()
  const [params, setParams] = useSearchParams()
  const filter = params.get('stock') ?? ''
  const [data, setData] = useState<AdminProduct[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [version, setVersion] = useState(0)
  const [search, setSearch] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    setPage(1)
    api<AdminProduct[]>(`/products/manage?limit=${PAGE}&page=1`, { signal: controller.signal })
      .then((list) => {
        setData(list)
        setHasMore(list.length === PAGE)
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(errorText(caught))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [version])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const next = await api<AdminProduct[]>(`/products/manage?limit=${PAGE}&page=${page + 1}`)
      setData((current) => [...(current ?? []), ...next])
      setHasMore(next.length === PAGE)
      setPage(page + 1)
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setLoadingMore(false)
    }
  }

  const reload = () => setVersion((value) => value + 1)

  const term = search.trim().toLowerCase()
  const shown = (data ?? []).filter((product) => {
    if (filter === 'active' && !product.isActive) return false
    if (filter === 'hidden' && product.isActive) return false
    if (filter === 'low' && (!product.isActive || product.stockMl >= LOW_STOCK_ML)) return false
    return !term || `${product.name} ${product.brand ?? ''}`.toLowerCase().includes(term)
  })

  return (
    <>
      <PageHeader
        title="Products"
        description="Each fragrance is sold in sizes with their own price. Stock is kept in millilitres and shared by all sizes."
        actions={
          <Button variant="primary" icon="plus" onClick={() => navigate('/admin/products/new')}>
            New product
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-stone-200/70 p-1 sm:rounded-lg" role="tablist" aria-label="Filter products">
          {FILTERS.map((item) => (
            <button key={item.value} role="tab" aria-selected={filter === item.value} onClick={() => setParams({ stock: item.value || null })} className={cx('h-9 shrink-0 rounded-lg px-3 text-[13px] whitespace-nowrap sm:h-8 sm:rounded-md', filter === item.value ? 'bg-white font-medium text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900')}>
              {item.label}
            </button>
          ))}
        </div>
        <Input type="search" placeholder="Search name or house" value={search} onChange={(event) => setSearch(event.target.value)} className="w-full sm:w-72" aria-label="Search products" />
      </div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <Card padded={false}>
          {shown.length === 0 ? (
            <EmptyState
              title={data.length === 0 ? 'No products yet' : 'Nothing matches'}
              description={data.length === 0 ? 'Add your first fragrance: its sizes, prices and a photo of the original bottle.' : undefined}
              action={data.length === 0 ? <Button variant="primary" onClick={() => navigate('/admin/products/new')}>New product</Button> : undefined}
            />
          ) : (
            <>
              {/* Mobile list */}
              <ul className="divide-y divide-stone-100 md:hidden">
                {shown.map((product) => {
                  const sizes = [...product.variants].sort((a, b) => a.ml - b.ml)
                  const cheapest = sizes.reduce<number | null>((min, size) => (min === null || Number(size.price) < min ? Number(size.price) : min), null)
                  return (
                    <li key={product.id}>
                      <Link to={`/admin/products/${product.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-stone-50">
                        <span className="flex h-14 w-11 flex-none items-center justify-center overflow-hidden rounded-lg bg-stone-100">
                          {product.images[0] ? <img src={product.images[0].url} alt="" className="h-full w-full object-cover" /> : <RefillBottle className="h-11 w-8" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-stone-900">{product.name}</span>
                          <span className="block truncate text-xs text-stone-500">
                            {[product.brand, product.category?.name].filter(Boolean).join(' · ') || '—'}
                          </span>
                          <span className="mt-1 block truncate text-xs text-stone-600">
                            {sizes.map((size) => size.ml).join(' · ')} ml
                            {cheapest !== null ? ` · from ${tmt(cheapest)}` : ''}
                          </span>
                        </span>
                        <span className="flex flex-none flex-col items-end gap-1.5">
                          <Badge tone={product.stockMl === 0 ? 'red' : product.stockMl < LOW_STOCK_ML ? 'amber' : 'neutral'}>{product.stockMl} ml</Badge>
                          {product.isActive ? <Badge tone="green">On sale</Badge> : <Badge>Hidden</Badge>}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[720px] text-left">
                  <thead className="border-b border-stone-200 text-xs text-stone-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Fragrance</th>
                      <th className="px-5 py-3 font-medium">Category</th>
                      <th className="px-5 py-3 font-medium">Sizes</th>
                      <th className="px-5 py-3 text-right font-medium">Stock</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {shown.map((product) => {
                      const sizes = [...product.variants].sort((a, b) => a.ml - b.ml)
                      const cheapest = sizes.reduce<number | null>((min, size) => (min === null || Number(size.price) < min ? Number(size.price) : min), null)
                      return (
                        <tr key={product.id} className="cursor-pointer hover:bg-stone-50" onClick={() => navigate(`/admin/products/${product.id}`)}>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <span className="flex h-12 w-10 flex-none items-center justify-center overflow-hidden rounded bg-stone-100">
                                {product.images[0] ? <img src={product.images[0].url} alt="" className="h-full w-full object-cover" /> : <RefillBottle className="h-10 w-8" />}
                              </span>
                              <span>
                                <Link to={`/admin/products/${product.id}`} className="font-medium text-stone-900 hover:underline">
                                  {product.name}
                                </Link>
                                <span className="block text-xs text-stone-500">{product.brand}</span>
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-stone-600">{product.category?.name ?? '—'}</td>
                          <td className="px-5 py-3 text-stone-600">
                            {sizes.map((size) => size.ml).join(' · ')} ml
                            {cheapest !== null && <span className="block text-xs text-stone-500">from {tmt(cheapest)}</span>}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Badge tone={product.stockMl === 0 ? 'red' : product.stockMl < LOW_STOCK_ML ? 'amber' : 'neutral'}>{product.stockMl} ml</Badge>
                          </td>
                          <td className="px-5 py-3">{product.isActive ? <Badge tone="green">On sale</Badge> : <Badge>Hidden</Badge>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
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
    </>
  )
}
