import { useCallback, useEffect, useRef, useState } from 'react'
import { RefillBottle } from '../../components/RefillBottle'
import { api } from '../../lib/api'
import { cardSrc } from '../../lib/images'
import { Link, useRouter, useSearchParams } from '../../lib/router'
import { useLoadOnScroll } from '../../lib/useLoadOnScroll'
import { flattenCategories, LOW_STOCK_ML, tmt } from '../format'
import type { AdminCategory, AdminCollection, AdminProduct } from '../types'
import type { AdminKey } from '../i18n'
import { Badge, Button, Card, cx, EmptyState, errorText, ErrorNote, Input, Loading, PageHeader, Select, Spinner, useApi, useUi } from '../ui'
import { useT } from '../i18n'

const PAGE = 50
const FILTERS: Array<{ value: string; label: AdminKey }> = [
  { value: '', label: 'All' },
  { value: 'active', label: 'On sale' },
  { value: 'hidden', label: 'Hidden' },
  { value: 'low', label: 'Running low' },
]

function buildListQuery(categoryId: string, collectionId: string) {
  const query = new URLSearchParams({ limit: String(PAGE) })
  if (categoryId) query.set('categoryId', categoryId)
  if (collectionId) query.set('collectionId', collectionId)
  return query.toString()
}

export function ProductsPage() {
  const a = useT()
  const { navigate } = useRouter()
  const { toast } = useUi()
  const [params, setParams] = useSearchParams()
  const filter = params.get('stock') ?? ''
  const selectedCategory = params.get('category') ?? ''
  const categories = useApi<AdminCategory[]>('/categories?limit=100')
  const categoryOptions = flattenCategories(categories.data ?? [])
  const selectedCollection = params.get('collection') ?? ''
  const collections = useApi<AdminCollection[]>('/collections/manage')
  const listQuery = buildListQuery(selectedCategory, selectedCollection)
  const [data, setData] = useState<AdminProduct[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasLoadMoreFailed, setHasLoadMoreFailed] = useState(false)
  const [version, setVersion] = useState(0)
  const [search, setSearch] = useState('')
  const listEndRef = useRef<HTMLDivElement>(null)
  const loadMoreControllerRef = useRef<AbortController | null>(null)
  const lastProductId = data?.at(-1)?.id

  useEffect(() => {
    const controller = new AbortController()
    loadMoreControllerRef.current?.abort()
    setLoading(true)
    setError(null)
    setHasLoadMoreFailed(false)
    api<AdminProduct[]>(`/products/manage?${listQuery}`, { signal: controller.signal })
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
  }, [version, listQuery])

  const loadMoreAfter = useCallback(
    async (cursor: number) => {
      const controller = new AbortController()
      loadMoreControllerRef.current = controller
      setLoadingMore(true)
      try {
        const next = await api<AdminProduct[]>(`/products/manage?${listQuery}&cursor=${cursor}`, { signal: controller.signal })
        setData((current) => [...(current ?? []), ...next])
        setHasMore(next.length === PAGE)
      } catch (caught) {
        if (controller.signal.aborted) return
        setHasLoadMoreFailed(true)
        toast(errorText(caught), 'error')
      } finally {
        setLoadingMore(false)
      }
    },
    [listQuery, toast],
  )

  const loadNextPage = useCallback(() => {
    if (lastProductId !== undefined) void loadMoreAfter(lastProductId)
  }, [lastProductId, loadMoreAfter])
  useLoadOnScroll(listEndRef, !loading && hasMore && !loadingMore && !hasLoadMoreFailed, loadNextPage)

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
        title={a('Products')}
        description={a('Each fragrance is sold in sizes with their own price. Stock is kept in millilitres and shared by all sizes.')}
        actions={
          <Button variant="primary" icon="plus" onClick={() => navigate('/admin/products/new')}>
            {a('New product')}
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-stone-200/70 p-1 sm:rounded-lg" role="tablist" aria-label={a('Filter products')}>
          {FILTERS.map((item) => (
            <button key={item.value} role="tab" aria-selected={filter === item.value} onClick={() => setParams({ stock: item.value || null })} className={cx('h-9 shrink-0 rounded-lg px-3 text-[13px] whitespace-nowrap sm:h-8 sm:rounded-md', filter === item.value ? 'bg-white font-medium text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900')}>
              {a(item.label)}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
          <Select value={selectedCategory} onChange={(event) => setParams({ category: event.target.value || null })} className="w-full sm:w-56" aria-label={a('Filter by category')}>
            <option value="">{a('All categories')}</option>
            {categoryOptions.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <Select value={selectedCollection} onChange={(event) => setParams({ collection: event.target.value || null })} className="w-full sm:w-56" aria-label={a('Filter by collection')}>
            <option value="">{a('All collections')}</option>
            {(collections.data ?? []).map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.name}
              </option>
            ))}
          </Select>
          <Input type="search" placeholder={a('Search name or house')} value={search} onChange={(event) => setSearch(event.target.value)} className="w-full sm:w-72" aria-label={a('Search products')} />
        </div>
      </div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <Card padded={false}>
          {shown.length === 0 ? (
            <EmptyState
              title={data.length === 0 ? a('No products yet') : a('Nothing matches')}
              description={data.length === 0 ? a('Add your first fragrance: its sizes, prices and a photo of the original bottle.') : undefined}
              action={data.length === 0 ? <Button variant="primary" onClick={() => navigate('/admin/products/new')}>{a('New product')}</Button> : undefined}
            />
          ) : (
            <>
              {/* Mobile list */}
              <ul className="divide-y divide-stone-100 md:hidden">
                {shown.map((product) => {
                  const sizes = [...product.variants].sort((a, b) => a.ml - b.ml)
                  const cheapestVariant = [...sizes].sort((x, y) => Number(x.finalPrice ?? x.price) - Number(y.finalPrice ?? y.price))[0]
                  const cheapestFinal = cheapestVariant ? Number(cheapestVariant.finalPrice ?? cheapestVariant.price) : null
                  const cheapestOriginal = cheapestVariant ? Number(cheapestVariant.price) : null
                  const hasDiscount = Boolean(product.activeDiscountPercent)
                  const outOfStock = product.inStock === false || product.stockMl === 0
                  return (
                    <li key={product.id}>
                      <Link to={`/admin/products/${product.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-stone-50">
                        <span className={cx('flex h-14 w-11 flex-none items-center justify-center overflow-hidden rounded-lg bg-stone-100', outOfStock && 'opacity-55 grayscale')}>
                          {product.images[0] ? <img src={cardSrc(product.images[0])} alt="" className="h-full w-full object-cover" /> : <RefillBottle className="h-11 w-8" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate font-medium text-stone-900">{product.name}</span>
                            {product.activeDiscountPercent ? (
                              <Badge tone="brand">-{product.activeDiscountPercent}%</Badge>
                            ) : product.discountPercent ? (
                              <Badge tone="neutral">-{product.discountPercent}%</Badge>
                            ) : null}
                          </span>
                          <span className="block truncate text-xs text-stone-500">
                            {[product.brand, product.category?.name].filter(Boolean).join(' · ') || '—'}
                          </span>
                          <span className="mt-1 block truncate text-xs text-stone-600">
                            {sizes.map((size) => size.ml).join(' · ')} ml
                            {cheapestFinal !== null ? (
                              <>
                                {' · '}
                                {hasDiscount && cheapestOriginal !== null && <span className="mr-1 text-stone-400 line-through">{tmt(cheapestOriginal)}</span>}
                                <span className={hasDiscount ? 'font-medium text-brand-700' : undefined}>{a('from {price}', { price: tmt(cheapestFinal) })}</span>
                              </>
                            ) : (
                              ''
                            )}
                          </span>
                        </span>
                        <span className="flex flex-none flex-col items-end gap-1.5">
                          <Badge tone={outOfStock ? 'red' : product.stockMl < LOW_STOCK_ML ? 'amber' : 'neutral'}>{product.stockMl} ml</Badge>
                          {product.isActive ? <Badge tone="green">{a('On sale')}</Badge> : <Badge>{a('Hidden')}</Badge>}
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
                      <th className="px-5 py-3 font-medium">{a('Fragrance')}</th>
                      <th className="px-5 py-3 font-medium">{a('Category')}</th>
                      <th className="px-5 py-3 font-medium">{a('Sizes')}</th>
                      <th className="px-5 py-3 text-right font-medium">{a('Stock')}</th>
                      <th className="px-5 py-3 font-medium">{a('Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {shown.map((product) => {
                      const sizes = [...product.variants].sort((a, b) => a.ml - b.ml)
                      const cheapestVariant = [...sizes].sort((x, y) => Number(x.finalPrice ?? x.price) - Number(y.finalPrice ?? y.price))[0]
                      const cheapestFinal = cheapestVariant ? Number(cheapestVariant.finalPrice ?? cheapestVariant.price) : null
                      const cheapestOriginal = cheapestVariant ? Number(cheapestVariant.price) : null
                      const hasDiscount = Boolean(product.activeDiscountPercent)
                      const outOfStock = product.inStock === false || product.stockMl === 0
                      return (
                        <tr key={product.id} className="cursor-pointer hover:bg-stone-50" onClick={() => navigate(`/admin/products/${product.id}`)}>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <span className={cx('flex h-12 w-10 flex-none items-center justify-center overflow-hidden rounded bg-stone-100', outOfStock && 'opacity-55 grayscale')}>
                                {product.images[0] ? <img src={cardSrc(product.images[0])} alt="" className="h-full w-full object-cover" /> : <RefillBottle className="h-10 w-8" />}
                              </span>
                              <span>
                                <span className="flex items-center gap-2">
                                  <Link to={`/admin/products/${product.id}`} className="font-medium text-stone-900 hover:underline">
                                    {product.name}
                                  </Link>
                                  {product.activeDiscountPercent ? (
                                    <Badge tone="brand">-{product.activeDiscountPercent}%</Badge>
                                  ) : product.discountPercent ? (
                                    <Badge tone="neutral">-{product.discountPercent}%</Badge>
                                  ) : null}
                                </span>
                                <span className="block text-xs text-stone-500">{product.brand}</span>
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-stone-600">{product.category?.name ?? '—'}</td>
                          <td className="px-5 py-3 text-stone-600">
                            {sizes.map((size) => size.ml).join(' · ')} ml
                            {cheapestFinal !== null && (
                              <span className="block text-xs text-stone-500">
                                {hasDiscount && cheapestOriginal !== null && <span className="mr-1.5 text-stone-400 line-through">{tmt(cheapestOriginal)}</span>}
                                <span className={hasDiscount ? 'font-medium text-brand-700' : undefined}>{a('from {price}', { price: tmt(cheapestFinal) })}</span>
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Badge tone={outOfStock ? 'red' : product.stockMl < LOW_STOCK_ML ? 'amber' : 'neutral'}>
                              {outOfStock && product.stockMl > 0 ? `${product.stockMl} ml · ${a('Out of stock')}` : `${product.stockMl} ml`}
                            </Badge>
                          </td>
                          <td className="px-5 py-3">{product.isActive ? <Badge tone="green">{a('On sale')}</Badge> : <Badge>{a('Hidden')}</Badge>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {hasMore && (
            <div ref={listEndRef} className="flex justify-center border-t border-stone-100 p-3 text-stone-500">
              {hasLoadMoreFailed ? (
                <Button size="sm" onClick={() => setHasLoadMoreFailed(false)}>
                  {a('Load more')}
                </Button>
              ) : (
                loadingMore && <Spinner />
              )}
            </div>
          )}
        </Card>
      )}
    </>
  )
}
