import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { ProductCard, ProductGridSkeleton } from '../components/ProductCard'
import { useI18n } from '../i18n'
import { api } from '../lib/api'
import { Link, useSearchParams } from '../lib/router'
import type { Product } from '../lib/types'
import { useSaved } from '../state/saved'
import { useSite } from '../state/site'

const PAGE_SIZE = 12
const SORTS = [
  { value: 'newest', label: 'sortNewest' },
  { value: 'price_asc', label: 'sortPriceAsc' },
  { value: 'price_desc', label: 'sortPriceDesc' },
  { value: 'name', label: 'sortName' },
] as const

export function ShopPage() {
  const [params, setParams] = useSearchParams()
  const { categories, collections } = useSite()
  const saved = useSaved()
  const { t, tr } = useI18n()
  const s = t.shop
  const category = params.get('category') ?? ''
  const collection = params.get('collection') ?? ''
  const q = params.get('q') ?? ''
  const sort = params.get('sort') ?? 'newest'
  const savedOnly = params.get('saved') === '1'

  const [products, setProducts] = useState<Product[] | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const [error, setError] = useState(false)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [searchText, setSearchText] = useState(q)

  const savedKey = saved.ids.join(',')
  const filters = new URLSearchParams()
  if (category) filters.set('category', category)
  if (collection) filters.set('collection', collection)
  if (q) filters.set('q', q)
  if (sort !== 'newest') filters.set('sort', sort)
  if (savedOnly) filters.set('ids', savedKey || '0')
  filters.set('limit', String(PAGE_SIZE))
  const filterKey = filters.toString()

  useEffect(() => setSearchText(q), [q])

  useEffect(() => {
    const controller = new AbortController()
    setProducts(null)
    setError(false)
    setLoadMoreError(false)
    setPage(1)
    if (savedOnly && !savedKey) {
      setProducts([])
      setHasMore(false)
      return
    }
    api<Product[]>(`/products?${filterKey}&page=1`, { signal: controller.signal })
      .then((list) => {
        setProducts(list)
        setHasMore(list.length === PAGE_SIZE)
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(caught instanceof Error)
      })
    return () => controller.abort()
  }, [filterKey, savedOnly, savedKey, reloadVersion])

  const loadMore = async () => {
    setLoadingMore(true)
    setLoadMoreError(false)
    try {
      const next = await api<Product[]>(`/products?${filterKey}&page=${page + 1}`)
      setProducts((current) => [...(current ?? []), ...next])
      setHasMore(next.length === PAGE_SIZE)
      setPage(page + 1)
    } catch {
      setLoadMoreError(true)
    } finally {
      setLoadingMore(false)
    }
  }

  const categoryInfo = categories.find((item) => item.slug === category)
  const collectionInfo = collections.find((item) => item.slug === collection)
  const title = savedOnly ? s.savedTitle : (collectionInfo && tr(collectionInfo, 'name')) ?? (categoryInfo && tr(categoryInfo, 'name')) ?? (q ? s.resultsFor(q) : s.allTitle)
  const description = savedOnly
    ? s.savedDescription
    : (collectionInfo && tr(collectionInfo, 'description')) ?? (categoryInfo && tr(categoryInfo, 'description')) ?? s.allDescription

  return (
    <section className="ctn page-pad">
      <div className="intro">
        <nav aria-label={s.breadcrumb} className="crumbs">
          <Link to="/">{t.common.home}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
        <h1 className="ttl page-title">{title}</h1>
        <p className="intro-p narrow">{description}</p>
      </div>

      <div className="toolbar">
        {/* Collections refine the category, so they are set apart: after a divider on desktop, on their own
            row on mobile, and drawn as rounded pills. */}
        <div className="chips">
          <div className="chip-row" role="group" aria-label={s.category}>
            <button className={`chip${!category && !collection && !savedOnly ? ' on' : ''}`} onClick={() => setParams({ category: null, collection: null, saved: null })}>
              {s.all}
            </button>
            {categories.map((item) => (
              <button key={item.id} className={`chip${category === item.slug ? ' on' : ''}`} aria-pressed={category === item.slug} onClick={() => setParams({ category: item.slug, saved: null })}>
                {tr(item, 'name')}
              </button>
            ))}
          </div>
          {(collections.length > 0 || saved.ids.length > 0) && (
            <div className="chip-row chip-row-col" role="group" aria-label={s.collections}>
              {collections.map((item) => (
                <button key={item.id} className={`chip chip-col${collection === item.slug ? ' on' : ''}`} aria-pressed={collection === item.slug} onClick={() => setParams({ collection: collection === item.slug ? null : item.slug, saved: null })}>
                  {tr(item, 'name')}
                </button>
              ))}
              {saved.ids.length > 0 && (
                <button className={`chip chip-col${savedOnly ? ' on' : ''}`} aria-pressed={savedOnly} onClick={() => setParams({ saved: savedOnly ? null : '1', category: null, collection: null })}>
                  {t.nav.saved(saved.ids.length)}
                </button>
              )}
            </div>
          )}
        </div>
        <div className="toolbar-right">
          <form
            className="search-in"
            role="search"
            onSubmit={(event) => {
              event.preventDefault()
              setParams({ q: searchText.trim() || null })
            }}
          >
            <Icon name="search" size={14} />
            <label htmlFor="shop-q" className="sr-only">
              {s.searchLabel}
            </label>
            <input id="shop-q" type="search" placeholder={s.searchPlaceholder} value={searchText} onChange={(event) => setSearchText(event.target.value)} onBlur={() => searchText.trim() !== q && setParams({ q: searchText.trim() || null })} />
          </form>
          <label htmlFor="sort" className="sr-only">
            {s.sortBy}
          </label>
          <select id="sort" className="sel" value={sort} onChange={(event) => setParams({ sort: event.target.value === 'newest' ? null : event.target.value })}>
            {SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {s[option.label]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="intro empty">
          <p className="err">{s.loadError}</p>
          <button type="button" className="btn-out mt-s" onClick={() => setReloadVersion((v) => v + 1)}>
            {t.common.tryAgain}
          </button>
        </div>
      )}
      {products && products.length === 0 && (
        <div className="intro empty">
          <p className="ttl empty-title">{savedOnly ? s.emptySavedTitle : s.emptyTitle}</p>
          <p className="muted">{savedOnly ? s.emptySavedBody : s.emptyBody}</p>
          <Link to="/shop" className="dlink">
            – {s.showAll} –
          </Link>
        </div>
      )}
      {!error && <div className="g4">{products ? products.map((product) => <ProductCard key={product.id} product={product} showPrice />) : <ProductGridSkeleton count={8} />}</div>}
      {hasMore && (
        <div className="intro more">
          {loadMoreError && <p className="err small mb-3">{s.loadMoreError}</p>}
          <button className="btn-out" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? s.loading : s.loadMore}
          </button>
        </div>
      )}
    </section>
  )
}
