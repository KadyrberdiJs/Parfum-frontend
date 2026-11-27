import { useState } from 'react'
import { RefillBottle } from '../../components/RefillBottle'
import { Link, useRouter, useSearchParams } from '../../lib/router'
import { LOW_STOCK_ML, tmt } from '../format'
import type { AdminProduct } from '../types'
import { Badge, Button, Card, cx, EmptyState, ErrorNote, Input, Loading, PageHeader, useApi } from '../ui'

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'On sale' },
  { value: 'hidden', label: 'Hidden' },
  { value: 'low', label: 'Running low' },
]

export function ProductsPage() {
  const { navigate } = useRouter()
  const [params, setParams] = useSearchParams()
  const filter = params.get('stock') ?? ''
  const { data, error, loading, reload } = useApi<AdminProduct[]>('/products/manage?limit=100')
  const [search, setSearch] = useState('')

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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-stone-100 p-1" role="tablist" aria-label="Filter products">
          {FILTERS.map((item) => (
            <button key={item.value} role="tab" aria-selected={filter === item.value} onClick={() => setParams({ stock: item.value || null })} className={cx('h-8 rounded-md px-3 text-[13px]', filter === item.value ? 'bg-white font-medium shadow-sm' : 'text-stone-600 hover:text-stone-900')}>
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
            <div className="overflow-x-auto">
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
          )}
        </Card>
      )}
    </>
  )
}
