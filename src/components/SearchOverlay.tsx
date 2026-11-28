import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { priceLabel } from '../lib/format'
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
      <button className="scrim" aria-label="Close search" onClick={onClose} />
      <div className="search-panel" role="dialog" aria-modal="true" aria-label="Search">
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
              Search fragrances
            </label>
            <input id="site-search" type="search" autoFocus placeholder="Search a fragrance or a house" value={query} onChange={(event) => setQuery(event.target.value)} />
            {query && (
              <button type="button" className="ulink small" onClick={() => setQuery('')}>
                Clear
              </button>
            )}
            <button type="button" className="icon-btn" aria-label="Close search" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
          {results === null && !searching && (
            <>
              {recent.length > 0 && (
                <div className="search-popular">
                  <div className="row-between">
                    <span className="muted small">Recent searches</span>
                    <button
                      type="button"
                      className="ulink tiny"
                      onClick={() => {
                        localStorage.removeItem(RECENT_KEY)
                        setRecent([])
                      }}
                    >
                      Clear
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
                  <span className="muted small">Most requested</span>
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
          {searching && <p className="muted small mt-s">Searching…</p>}
          {results && !searching && (
            <div className="search-results">
              {results.map((product) => (
                <Link
                  key={product.id}
                  to={`/products/${product.slug}`}
                  className="search-row"
                  onClick={() => {
                    saveRecent(query)
                    onClose()
                  }}
                >
                  <span className="thumb">{product.images[0] ? <img src={product.images[0].url} alt="" loading="lazy" decoding="async" /> : <RefillBottle title={product.name} />}</span>
                  <span className="search-text">
                    <span>{product.name}</span>
                    <span className="acc small">{product.brand}</span>
                  </span>
                  <span className="muted small">{priceLabel(product)}</span>
                </Link>
              ))}
              {results.length > 0 && (
                <button type="button" className="dlink mt-s" onClick={() => submitQuery(query)}>
                  – View all results for “{query.trim()}” –
                </button>
              )}
              {results.length === 0 && <p className="muted">No fragrance found for “{query.trim()}”. Ask us on Instagram — we may be able to source it.</p>}
            </div>
          )}
        </form>
      </div>
    </>
  )
}
