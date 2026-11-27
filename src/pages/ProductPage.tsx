import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { ProductCard } from '../components/ProductCard'
import { RefillBottle } from '../components/RefillBottle'
import { api, ApiError } from '../lib/api'
import { bottleDetail, bottleName, money, pricePerMl } from '../lib/format'
import { Link } from '../lib/router'
import type { Product } from '../lib/types'
import { useCart } from '../state/cart'
import { useSaved } from '../state/saved'
import { useSite } from '../state/site'

const INSTAGRAM = 'https://www.instagram.com/gladius_fragrance/'

export function ProductPage({ slug }: { slug: string }) {
  const [product, setProduct] = useState<Product | null>(null)
  const [missing, setMissing] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [related, setRelated] = useState<Product[]>([])

  useEffect(() => {
    const controller = new AbortController()
    setProduct(null)
    setMissing(false)
    setLoadError(false)
    api<Product>(`/products/slug/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((loaded) => {
        setProduct(loaded)
        document.title = `${loaded.name}${loaded.brand ? ` by ${loaded.brand}` : ''} — Gladius`
        const category = loaded.category?.slug
        return api<Product[]>(`/products?limit=5${category ? `&category=${category}` : ''}`, { signal: controller.signal })
      })
      .then((list) => list && setRelated(list.filter((item) => item.slug !== slug).slice(0, 4)))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 404) setMissing(true)
        else setLoadError(true)
      })
    return () => {
      controller.abort()
      document.title = 'Gladius — Silent elegance, unforgettable presence'
    }
  }, [slug, reloadVersion])

  if (missing)
    return (
      <section className="ctn sec intro">
        <h1 className="ttl sec-title">This fragrance is not available</h1>
        <p className="intro-p">It may have been removed from the collection.</p>
        <Link to="/shop" className="dlink mt-s">
          – Discover fragrances –
        </Link>
      </section>
    )
  if (loadError)
    return (
      <section className="ctn sec intro">
        <h1 className="ttl sec-title">Could not load this fragrance</h1>
        <p className="intro-p">Please check your connection and try again.</p>
        <button type="button" className="btn-out mt-m" onClick={() => setReloadVersion((v) => v + 1)}>
          Try again
        </button>
      </section>
    )
  if (!product) return <div className="ctn page-pad"><div className="pdp"><div className="gt skeleton" /><div /></div></div>

  return (
    <>
      <ProductDetail product={product} />
      {related.length > 0 && (
        <section className="ctn sec intro" aria-labelledby="related">
          <h2 id="related" className="ttl sec-title">
            You May Also Like
          </h2>
          <div className="g4 grid-wide">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}

function ProductDetail({ product }: { product: Product }) {
  const cart = useCart()
  const saved = useSaved()
  const { home } = useSite()
  const variants = [...product.variants].sort((a, b) => a.ml - b.ml)
  const inCartMl = cart.cart.items.filter((line) => line.productId === product.id).reduce((sum, line) => sum + line.ml * line.quantity, 0)
  const canAdd = (ml: number) => product.stockMl - inCartMl >= ml
  const defaultVariant = variants.find((variant) => variant.ml === 30 && canAdd(variant.ml)) ?? variants.find((variant) => canAdd(variant.ml)) ?? variants[0]
  const [selectedId, setSelectedId] = useState(defaultVariant?.id)
  const [descriptionOpen, setDescriptionOpen] = useState(false)
  const [galleryIndex, setGalleryIndex] = useState(0)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const gallery = useRef<HTMLDivElement>(null)

  const selected = variants.find((variant) => variant.id === selectedId) ?? defaultVariant
  const soldOut = variants.every((variant) => !variant.available)
  const left = product.stockMl - inCartMl
  const perMl = pricePerMl(variants[0])
  const isSaved = saved.has(product.id)
  const description = product.description ?? ''
  const cut = description.lastIndexOf(' ', 110)
  const shortDescription = description.length > 110 ? `${description.slice(0, cut > 0 ? cut : 110)}…` : description
  const giftFrom = home?.giftPackages.length ? Math.min(...home.giftPackages.map((gift) => Number(gift.price))) : null
  const photos = product.images.slice(0, 3)
  const tiles = photos.length + 1

  useEffect(() => {
    return () => cart.clearError()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (lightboxIndex === null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxIndex(null)
      else if (event.key === 'ArrowLeft') setLightboxIndex((i) => (i === null ? null : (i - 1 + photos.length) % photos.length))
      else if (event.key === 'ArrowRight') setLightboxIndex((i) => (i === null ? null : (i + 1) % photos.length))
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [lightboxIndex, photos.length])

  const scrollToTile = (index: number) => {
    const element = gallery.current
    if (!element) return
    element.scrollTo({ left: index * element.clientWidth, behavior: 'smooth' })
    setGalleryIndex(index)
  }

  const addLabel = soldOut
    ? 'Sold out'
    : selected && !canAdd(selected.ml)
      ? 'Not enough left for this size'
      : `Add to Cart — ${selected ? money(selected.price) : ''}`
  const stockLabel = soldOut ? 'Sold out — we are restocking' : left < 80 ? `Only ${left} ml left · refilled to order` : 'Refilled to order · we call to confirm'

  const onGalleryScroll = () => {
    const element = gallery.current
    if (element) setGalleryIndex(Math.round(element.scrollLeft / Math.max(1, element.clientWidth)))
  }

  const addButton = (
    <button className="btn-cart" disabled={soldOut || cart.busy || !selected || !canAdd(selected.ml)} onClick={() => selected && cart.add(selected.id)}>
      {cart.busy ? 'Adding…' : addLabel}
    </button>
  )

  return (
    <section className="ctn pdp-wrap">
      <nav aria-label="Breadcrumb" className="crumbs crumbs-left">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        {product.category && (
          <>
            <Link to={`/shop?category=${product.category.slug}`}>{product.category.name}</Link>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span aria-current="page">{product.name}</span>
      </nav>
      <div className="pdp">
        <div>
          <div ref={gallery} className={`pdp-gal${tiles === 1 ? ' single' : ''}`} onScroll={onGalleryScroll} aria-label="Images">
            {photos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                className="gt gt-btn"
                aria-label={`Zoom photo ${index + 1} of ${photos.length}`}
                onClick={() => setLightboxIndex(index)}
              >
                <img
                  src={photo.url}
                  alt={index === 0 ? `${product.name}${product.brand ? ` by ${product.brand}` : ''} — original bottle` : ''}
                  loading={index === 0 ? undefined : 'lazy'}
                  decoding="async"
                />
              </button>
            ))}
            <div className="gt gt-art">
              <div className="gt-in">
                <RefillBottle ml={selected?.ml ?? 30} title={product.name} />
              </div>
              <span className="gt-cap">Your Gladius refill · {selected?.ml ?? 30} ml</span>
            </div>
          </div>
          {tiles > 1 && (
            <div className="dashes dashes-ink gal-dots mob" role="group" aria-label="Gallery slides">
              {Array.from({ length: tiles }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  className={`dash${index === galleryIndex ? ' on' : ''}`}
                  aria-label={`View image ${index + 1}`}
                  aria-pressed={index === galleryIndex}
                  onClick={() => scrollToTile(index)}
                />
              ))}
            </div>
          )}
        </div>

        <div className="pdp-info">
          <div className="pi-head">
            <div>
              <h1 className="pi-name">{product.name}</h1>
              {product.brand && <span className="acc">{product.brand}</span>}
            </div>
            <div className="pi-head-right">
              <span className="mob pi-price-m">{selected ? money(selected.price) : ''}</span>
              <button className="icon-btn pi-save" aria-label={isSaved ? 'Remove from saved' : 'Save fragrance'} aria-pressed={isSaved} onClick={() => saved.toggle(product.id)}>
                <Icon name="bookmark" className={isSaved ? 'filled' : ''} />
              </button>
            </div>
          </div>
          <div className="desk pi-price">
            <span>{selected ? money(selected.price) : ''}</span>
            {perMl !== null && <span className="muted small">· {money(perMl)} per ml</span>}
          </div>
          <hr className="rule" />

          {selected && (
            <span className="pi-label">
              Size : {selected.ml} ml — {bottleName(selected.ml)}
              {bottleDetail(selected.ml) ? `, ${bottleDetail(selected.ml)}` : ''}
            </span>
          )}
          <div className="sw-row" role="group" aria-label="Choose your size">
            {variants.map((variant) => (
              <button
                key={variant.id}
                className={`sw${variant.id === selected?.id ? ' on' : ''}`}
                aria-pressed={variant.id === selected?.id}
                aria-label={`${variant.ml} ml, ${bottleName(variant.ml)}, ${money(variant.price)}`}
                disabled={!variant.available || !canAdd(variant.ml)}
                onClick={() => {
                  setSelectedId(variant.id)
                  cart.clearError()
                }}
              >
                <span className="sw-art">
                  <RefillBottle ml={variant.ml} />
                </span>
                <span className="sw-ml">{variant.ml} ml</span>
                <span className="muted tiny">{money(variant.price)}</span>
              </button>
            ))}
          </div>
          <hr className="rule" />

          <Link to="/#gift" className="pi-row">
            <span>
              Gift wrapping : <span className="acc">{giftFrom !== null ? `from ${money(giftFrom)}, chosen at checkout` : 'chosen at checkout'}</span>
            </span>
            <Icon name="right" size={14} />
          </Link>
          <hr className="rule" />

          <p className="pi-stock">{stockLabel}</p>
          <div className="desk-block">{addButton}</div>
          {cart.error && (
            <p className="err small" role="alert">
              {cart.error}
            </p>
          )}

          <div className="pi-links">
            <p>
              Gift wrapping <Link to="/#gift" className="ulink">Discover more</Link>
            </p>
            <p>
              Saved fragrances <Link to="/shop?saved=1" className="ulink">View</Link>
            </p>
            <p>
              You need help? <a className="ulink" href={INSTAGRAM} target="_blank" rel="noopener noreferrer">Contact us</a>
            </p>
          </div>

          {description && (
            <p className="pi-desc">
              {descriptionOpen ? description : shortDescription}{' '}
              {description.length > 110 && (
                <button className="acc inline" onClick={() => setDescriptionOpen((open) => !open)}>
                  {descriptionOpen ? 'Read less' : 'Read more'}
                </button>
              )}
            </p>
          )}

          <hr className="rule rule-tight" />
          <details>
            <summary>
              The refill
              <Icon name="plus" size={14} className="plus" />
            </summary>
            <p className="details-body">
              We decant {product.name} from the original{product.brand ? ` ${product.brand}` : ''} bottle into a Gladius bottle and label it by hand. 10 and 20 ml come as travel sprays with a gold cap, 30 ml in a round flacon, 50 ml in a square flacon with a wooden cap.
            </p>
          </details>
          <hr className="rule rule-tight" />
          <details>
            <summary>
              Delivery &amp; pickup
              <Icon name="plus" size={14} className="plus" />
            </summary>
            <p className="details-body">Choose delivery or pickup from the Gladius boutique at checkout. We call to confirm your order and the delivery fee before anything is sent. Pickup is free, and no payment is taken online.</p>
          </details>
          <hr className="rule rule-tight" />
        </div>
      </div>
      <div className="sticky-buy">{addButton}</div>
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${product.name} photo`}>
          <button type="button" className="lightbox-bg" aria-label="Close zoom" onClick={() => setLightboxIndex(null)} />
          <button type="button" className="lightbox-close icon-btn" aria-label="Close zoom" onClick={() => setLightboxIndex(null)}>
            <Icon name="close" size={22} />
          </button>
          {photos.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox-nav lightbox-prev icon-btn"
                aria-label="Previous photo"
                onClick={() => setLightboxIndex((lightboxIndex - 1 + photos.length) % photos.length)}
              >
                <Icon name="left" size={22} />
              </button>
              <button
                type="button"
                className="lightbox-nav lightbox-next icon-btn"
                aria-label="Next photo"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % photos.length)}
              >
                <Icon name="right" size={22} />
              </button>
            </>
          )}
          <img src={photos[lightboxIndex].url} alt={product.name} className="lightbox-img" />
        </div>
      )}
    </section>
  )
}
