import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useI18n } from '../i18n'
import { activeDiscount, isSoldOut, originalPriceLabel, priceLabel } from '../lib/format'
import { cardSrc } from '../lib/images'
import { Link, useRouter } from '../lib/router'
import type { Product } from '../lib/types'
import { Icon } from './Icon'
import { RefillBottle } from './RefillBottle'

const RECENT_KEY = 'gladius.recentSearches'
let cachedPopular: Product[] | null = null

function readRecent(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, 6) : []
  } catch {
    return []
  }
}

function saveRecent(term: string) {
  const cleaned = term.trim()
  if (!cleaned) return
  try {
    const next = [cleaned, ...readRecent().filter((item) => item.toLowerCase() !== cleaned.toLowerCase())].slice(0, 6)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
}

export function SearchOverlay({ onClose }: { onClose: () => void }) {
  const { navigate } = useRouter()
  const { t } = useI18n()
  const s = t.search
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Product[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [popular, setPopular] = useState<Product[]>(() => cachedPopular ?? [])
  const [recent, setRecent] = useState<string[]>(readRecent)

  useEffect(() => {
    if (cachedPopular) return
    const controller = new AbortController()
    api<Product[]>('/products?collection=bestsellers&limit=6', { signal: controller.signal })
      .then((list) => {
        cachedPopular = list
        setPopular(list)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const text = query.trim()
    if (!text) {
      setResults(null)
      setSearching(false)
      return
    }
    const controller = new AbortController()
    setSearching(true)
    const timer = window.setTimeout(() => {
      api<Product[]>(`/products?limit=6&q=${encodeURIComponent(text)}`, { signal: controller.signal })
        .then((list) => {
          setResults(list)
          setSearching(false)
        })
        .catch(() => {
          if (!controller.signal.aborted) setSearching(false)
        })
    }, 220)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const submitQuery = (raw: string) => {
    const text = raw.trim()
    if (text) saveRecent(text)
    onClose()
    navigate(text ? `/shop?q=${encodeURIComponent(text)}` : '/shop')
  }

  return (
    <>
      <button className="scrim" aria-label={s.close} onClick={onClose} />
      <div className="search-panel" role="dialog" aria-modal="true" aria-label={s.dialog}>
        <form
          className="search-inner"
          onSubmit={(event) => {
            event.preventDefault()
            submitQuery(query)
          }}
        >
          <div className="search-field">
            <Icon name="search" />
            <label htmlFor="site-search" className="sr-only">
              {s.label}
            </label>
            <input id="site-search" type="search" autoFocus placeholder={s.placeholder} value={query} onChange={(event) => setQuery(event.target.value)} />
            {query && (
              <button type="button" className="ulink small" onClick={() => setQuery('')}>
                {s.clear}
              </button>
            )}
            <button type="button" className="icon-btn" aria-label={s.close} onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
          {results === null && !searching && (
            <>
              {recent.length > 0 && (
                <div className="search-popular">
                  <div className="row-between">
                    <span className="muted small">{s.recent}</span>
                    <button
                      type="button"
                      className="ulink tiny"
                      onClick={() => {
                        localStorage.removeItem(RECENT_KEY)
                        setRecent([])
                      }}
                    >
                      {s.clear}
                    </button>
                  </div>
                  <div className="chips">
                    {recent.map((term) => (
                      <button key={term} type="button" className="chip on" onClick={() => setQuery(term)}>
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {popular.length > 0 && (
                <div className="search-popular">
                  <span className="muted small">{s.popular}</span>
                  <div className="chips">
                    {popular.map((product) => (
                      <Link key={product.id} to={`/products/${product.slug}`} className="chip on" onClick={onClose}>
                        {product.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          {searching && <p className="muted small mt-s">{s.searching}</p>}
          {results && !searching && (
            <div className="search-results">
              {results.map((product) => {
                const soldOut = isSoldOut(product)
                const discount = activeDiscount(product)
                const originalPrice = originalPriceLabel(product, t)
                return (
                  <Link
                    key={product.id}
                    to={`/products/${product.slug}`}
                    className={`search-row${soldOut ? ' is-sold-out' : ''}`}
                    onClick={() => {
                      saveRecent(query)
                      onClose()
                    }}
                  >
                    <span className="thumb">{product.images[0] ? <img src={cardSrc(product.images[0])} alt="" loading="lazy" decoding="async" /> : <RefillBottle title={product.name} />}</span>
                    <span className="search-text">
                      <span className="row-gap">
                        <span>{product.name}</span>
                        {soldOut ? (
                          <span className="muted tiny">({t.card.soldOut})</span>
                        ) : discount ? (
                          <span className="sale-pill">-{discount}%</span>
                        ) : null}
                      </span>
                      <span className="acc small">{product.brand}</span>
                    </span>
                    <span className="price-stack small">
                      {originalPrice && <span className="price-old tiny">{originalPrice}</span>}
                      <span className={originalPrice ? 'price-sale' : 'muted'}>{priceLabel(product, t)}</span>
                    </span>
                  </Link>
                )
              })}
              {results.length > 0 && (
                <button type="button" className="dlink mt-s" onClick={() => submitQuery(query)}>
                  – {s.viewAll(query.trim())} –
                </button>
              )}
              {results.length === 0 && <p className="muted">{s.none(query.trim())}</p>}
            </div>
          )}
        </form>
      </div>
    </>
  )
}
