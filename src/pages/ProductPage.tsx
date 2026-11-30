import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { ProductCard } from '../components/ProductCard'
import { RefillBottle } from '../components/RefillBottle'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'
import { activeDiscount, bottleDetail, bottleName, effectivePrice, isSoldOut, money } from '../lib/format'
import { detailSrc } from '../lib/images'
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
  const { t } = useI18n()

  useEffect(() => {
    const controller = new AbortController()
    setProduct(null)
    setMissing(false)
    setLoadError(false)
    api<Product>(`/products/slug/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((loaded) => {
        setProduct(loaded)
        const category = loaded.category?.slug
        return api<Product[]>(`/products?limit=5${category ? `&category=${category}` : ''}`, { signal: controller.signal })
      })
      .then((list) => list && setRelated(list.filter((item) => item.slug !== slug).slice(0, 4)))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 404) setMissing(true)
        else setLoadError(true)
      })
    return () => controller.abort()
  }, [slug, reloadVersion])

  // The tab title follows the product and the language; it goes back to the site title on leaving.
  useEffect(() => {
    if (!product) return
    document.title = t.meta.productTitle(product.name, product.brand)
    return () => {
      document.title = t.meta.title
    }
  }, [product, t])

  if (missing)
    return (
      <section className="ctn sec intro">
        <h1 className="ttl sec-title">{t.product.missingTitle}</h1>
        <p className="intro-p">{t.product.missingBody}</p>
        <Link to="/shop" className="dlink mt-s">
          – {t.common.discoverFragrances} –
        </Link>
      </section>
    )
  if (loadError)
    return (
      <section className="ctn sec intro">
        <h1 className="ttl sec-title">{t.product.loadErrorTitle}</h1>
        <p className="intro-p">{t.product.loadErrorBody}</p>
        <button type="button" className="btn-out mt-m" onClick={() => setReloadVersion((v) => v + 1)}>
          {t.common.tryAgain}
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
            {t.product.related}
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
  const { t, tr } = useI18n()
  const p = t.product
  const name = product.name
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
  const soldOut = isSoldOut(product)
  const discount = activeDiscount(product)
  const selectedPrice = selected ? effectivePrice(selected) : ''
  const left = product.stockMl - inCartMl
  const isSaved = saved.has(product.id)
  const description = product.description ?? ''
  const cut = description.lastIndexOf(' ', 110)
  const shortDescription = description.length > 110 ? `${description.slice(0, cut > 0 ? cut : 110)}…` : description
  const giftFrom = home?.giftPackages.length ? Math.min(...home.giftPackages.map((gift) => Number(gift.price))) : null
  const photos = product.images.slice(0, 4)
  const tiles = Math.max(photos.length, 1)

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

  const addLabel = soldOut ? p.soldOut : selected && !canAdd(selected.ml) ? p.notEnoughForSize : p.addToCart(selected ? money(selectedPrice) : '')
  const stockLabel = soldOut ? p.soldOutRestocking : left < 80 ? p.onlyLeft(left) : p.refilledToOrder

  const onGalleryScroll = () => {
    const element = gallery.current
    if (element) setGalleryIndex(Math.round(element.scrollLeft / Math.max(1, element.clientWidth)))
  }

  const addButton = (
    <button className="btn-cart" disabled={soldOut || cart.busy || !selected || !canAdd(selected.ml)} onClick={() => selected && cart.add(selected.id)}>
      {cart.busy ? p.adding : addLabel}
    </button>
  )

  return (
    <section className="ctn pdp-wrap">
      <nav aria-label={t.shop.breadcrumb} className="crumbs crumbs-left">
        <Link to="/">{t.common.home}</Link>
        <span aria-hidden="true">/</span>
        {product.category && (
          <>
            <Link to={`/shop?category=${product.category.slug}`}>{tr(product.category, 'name')}</Link>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span aria-current="page">{name}</span>
      </nav>
      <div className="pdp">
        <div>
          <div ref={gallery} className={`pdp-gal${tiles === 1 ? ' single' : ''}${soldOut ? ' is-sold-out' : ''}`} onScroll={onGalleryScroll} aria-label={p.images}>
            {photos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                className="gt gt-btn"
                aria-label={p.zoomPhoto(index + 1, photos.length)}
                onClick={() => setLightboxIndex(index)}
              >
                <img
                  src={detailSrc(photo)}
                  alt={index === 0 ? p.originalBottle(name, product.brand) : ''}
                  loading={index === 0 ? undefined : 'lazy'}
                  decoding="async"
                />
              </button>
            ))}
            {photos.length === 0 && (
              <div className="gt">
                <div className="gt-in">
                  <RefillBottle ml={selected?.ml ?? 30} title={name} />
                </div>
              </div>
            )}
          </div>
          {tiles > 1 && (
            <div className="dashes dashes-ink gal-dots mob" role="group" aria-label={p.gallerySlides}>
              {Array.from({ length: tiles }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  className={`dash${index === galleryIndex ? ' on' : ''}`}
                  aria-label={p.viewImage(index + 1)}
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
              <h1 className="pi-name">{name}</h1>
              {product.brand && <span className="acc">{product.brand}</span>}
            </div>
            <div className="pi-head-right">
              <span className="mob pi-price-m">
                {selected && discount ? (
                  <>
                    <span className="price-old small">{money(selected.price)}</span>
                    <span className="price-sale">{money(selectedPrice)}</span>
                  </>
                ) : (
                  selected ? money(selectedPrice) : ''
                )}
              </span>
              <button className="icon-btn pi-save" aria-label={isSaved ? p.removeSaved : p.save} aria-pressed={isSaved} onClick={() => saved.toggle(product.id)}>
                <Icon name="bookmark" className={isSaved ? 'filled' : ''} />
              </button>
            </div>
          </div>
          <div className="desk pi-price">
            {selected && discount ? (
              <>
                <span className="price-sale">{money(selectedPrice)}</span>
                <span className="price-old small">{money(selected.price)}</span>
                <span className="sale-pill">-{discount}%</span>
              </>
            ) : (
              <span>{selected ? money(selectedPrice) : ''}</span>
            )}
          </div>
          {discount && (
            <div className="mob mt-s">
              <span className="sale-pill">-{discount}%</span>
            </div>
          )}
          <hr className="rule" />

          {selected && (
            <span className="pi-label">
              {p.size} : {selected.ml} {t.common.ml} — {bottleName(selected.ml, t)}
              {bottleDetail(selected.ml, t) ? `, ${bottleDetail(selected.ml, t)}` : ''}
            </span>
          )}
          <div className="sw-row" role="group" aria-label={p.chooseSize}>
            {variants.map((variant) => {
              const variantFinalPrice = effectivePrice(variant)
              return (
                <button
                  key={variant.id}
                  className={`sw${variant.id === selected?.id ? ' on' : ''}`}
                  aria-pressed={variant.id === selected?.id}
                  aria-label={`${variant.ml} ${t.common.ml}, ${bottleName(variant.ml, t)}, ${money(variantFinalPrice)}`}
                  disabled={!variant.available || !canAdd(variant.ml)}
                  onClick={() => {
                    setSelectedId(variant.id)
                    cart.clearError()
                  }}
                >
                  <span className="sw-art">
                    <RefillBottle ml={variant.ml} />
                  </span>
                  <span className="sw-ml">{variant.ml} {t.common.ml}</span>
                  {discount ? (
                    <>
                      <span className="price-old tiny">{money(variant.price)}</span>
                      <span className="price-sale tiny">{money(variantFinalPrice)}</span>
                    </>
                  ) : (
                    <span className="muted tiny">{money(variant.price)}</span>
                  )}
                </button>
              )
            })}
          </div>
          <hr className="rule" />

          <Link to="/#gift" className="pi-row">
            <span>
              {p.giftWrapping} : <span className="acc">{giftFrom !== null ? p.giftFrom(money(giftFrom)) : p.giftAtCheckout}</span>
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
              {p.giftWrapping} <Link to="/#gift" className="ulink">{p.discoverMore}</Link>
            </p>
            <p>
              {p.savedFragrances} <Link to="/shop?saved=1" className="ulink">{p.view}</Link>
            </p>
            <p>
              {p.needHelp} <a className="ulink" href={INSTAGRAM} target="_blank" rel="noopener noreferrer">{t.common.contactUs}</a>
            </p>
          </div>

          {description && (
            <p className="pi-desc">
              {descriptionOpen ? description : shortDescription}{' '}
              {description.length > 110 && (
                <button className="acc inline" onClick={() => setDescriptionOpen((open) => !open)}>
                  {descriptionOpen ? p.readLess : p.readMore}
                </button>
              )}
            </p>
          )}

          <hr className="rule rule-tight" />
          <details>
            <summary>
              {p.refillTitle}
              <Icon name="plus" size={14} className="plus" />
            </summary>
            <p className="details-body">
              {p.refillBody(name, product.brand)}
            </p>
          </details>
          <hr className="rule rule-tight" />
          <details>
            <summary>
              {p.deliveryTitle}
              <Icon name="plus" size={14} className="plus" />
            </summary>
            <p className="details-body">{p.deliveryBody}</p>
          </details>
          <hr className="rule rule-tight" />
        </div>
      </div>
      <div className="sticky-buy">{addButton}</div>
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={p.photo(name)}>
          <button type="button" className="lightbox-bg" aria-label={p.closeZoom} onClick={() => setLightboxIndex(null)} />
          <button type="button" className="lightbox-close icon-btn" aria-label={p.closeZoom} onClick={() => setLightboxIndex(null)}>
            <Icon name="close" size={22} />
          </button>
          {photos.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox-nav lightbox-prev icon-btn"
                aria-label={p.prevPhoto}
                onClick={() => setLightboxIndex((lightboxIndex - 1 + photos.length) % photos.length)}
              >
                <Icon name="left" size={22} />
              </button>
              <button
                type="button"
                className="lightbox-nav lightbox-next icon-btn"
                aria-label={p.nextPhoto}
                onClick={() => setLightboxIndex((lightboxIndex + 1) % photos.length)}
              >
                <Icon name="right" size={22} />
              </button>
            </>
          )}
          <img src={photos[lightboxIndex].url} alt={name} className="lightbox-img" />
        </div>
      )}
    </section>
  )
}
