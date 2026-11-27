import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { fromPrice } from '../lib/format'
import { Link, useRouter } from '../lib/router'
import type { Product } from '../lib/types'
import { Icon } from './Icon'
import { RefillBottle } from './RefillBottle'

export function SearchOverlay({ onClose }: { onClose: () => void }) {
  const { navigate } = useRouter()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Product[] | null>(null)
  const [popular, setPopular] = useState<Product[]>([])

  useEffect(() => {
    api<Product[]>('/products?collection=bestsellers&limit=6')
      .then(setPopular)
      .catch(() => setPopular([]))
  }, [])

  useEffect(() => {
    const text = query.trim()
    if (!text) {
      setResults(null)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      api<Product[]>(`/products?limit=6&q=${encodeURIComponent(text)}`, { signal: controller.signal })
        .then(setResults)
        .catch(() => undefined)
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

  return (
    <>
      <button className="scrim" aria-label="Close search" onClick={onClose} />
      <div className="search-panel" role="dialog" aria-modal="true" aria-label="Search">
        <form
          className="search-inner"
          onSubmit={(event) => {
            event.preventDefault()
            onClose()
            navigate(`/shop?q=${encodeURIComponent(query.trim())}`)
          }}
        >
          <div className="search-field">
            <Icon name="search" />
            <label htmlFor="site-search" className="sr-only">
              Search fragrances
            </label>
            <input id="site-search" type="search" autoFocus placeholder="Search a fragrance or a house" value={query} onChange={(event) => setQuery(event.target.value)} />
            <button type="button" className="icon-btn" aria-label="Close search" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
          {results === null && popular.length > 0 && (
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
          {results && (
            <div className="search-results">
              {results.map((product) => (
                <Link key={product.id} to={`/products/${product.slug}`} className="search-row" onClick={onClose}>
                  <span className="thumb">{product.images[0] ? <img src={product.images[0].url} alt="" /> : <RefillBottle title={product.name} />}</span>
                  <span className="search-text">
                    <span>{product.name}</span>
                    <span className="acc small">{product.brand}</span>
                  </span>
                  <span className="muted small">{fromPrice(product)}</span>
                </Link>
              ))}
              {results.length === 0 && <p className="muted">No fragrance found for “{query.trim()}”. Ask us on Instagram — we may be able to source it.</p>}
            </div>
          )}
        </form>
      </div>
    </>
  )
}
