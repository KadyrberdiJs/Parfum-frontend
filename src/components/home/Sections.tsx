import { useRef, useState } from 'react'
import { money } from '../../lib/format'
import { useI18n } from '../../i18n'
import { SmartLink } from '../../lib/router'
import type { GiftPackage, HomeSection } from '../../lib/types'
import { Icon, isIconName } from '../Icon'
import { ProductCard } from '../ProductCard'

function Paragraphs({ text, className = 'intro-p' }: { text: string | null; className?: string }) {
  if (!text) return null
  return (
    <>
      {text.split(/\n{2,}/).map((paragraph, index) => (
        <p key={index} className={className}>
          {paragraph}
        </p>
      ))}
    </>
  )
}

function DashLink({ url, label, className = '' }: { url: string | null; label: string | null; className?: string }) {
  const { t } = useI18n()
  if (!url) return null
  return (
    <SmartLink to={url} className={`dlink ${className}`}>
      – {label || t.common.discoverMore} –
    </SmartLink>
  )
}

// "The Refill Edit": centred intro and a switch between categories (or collections), four products each.
export function ProductTabsSection({ section }: { section: HomeSection }) {
  const { t, tr } = useI18n()
  const tabs = section.items.filter((item) => item.products?.length)
  const [active, setActive] = useState(0)
  const tab = tabs[active] ?? tabs[0]
  return (
    <section className="ctn sec intro" aria-labelledby={`s${section.id}`}>
      {tr(section, 'title') && (
        <h2 id={`s${section.id}`} className="ttl sec-title">
          {tr(section, 'title')}
        </h2>
      )}
      <DashLink url={section.linkUrl} label={tr(section, 'linkLabel')} className="mt-s" />
      <Paragraphs text={tr(section, 'body')} />
      {tabs.length > 1 && (
        <div className="seg" role="tablist" aria-label={t.home.chooseSelection}>
          {tabs.map((item, index) => (
            <button key={item.id} role="tab" className={index === active ? 'on' : ''} aria-selected={index === active} onClick={() => setActive(index)}>
              {tr(item, 'title') ?? (item.category && tr(item.category, 'name')) ?? (item.collection && tr(item.collection, 'name'))}
            </button>
          ))}
        </div>
      )}
      {tab && (
        <div className="g4 grid-wide" key={tab.id}>
          {tab.products!.map((product) => (
            <div key={product.id} className="fade">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export function TilesSection({ section }: { section: HomeSection }) {
  const { t, tr } = useI18n()
  const tiles = section.items.filter((item) => item.image)
  if (tiles.length === 0) return null
  return (
    <section className="ctn g3 tiles" aria-label={tr(section, 'title') ?? t.home.collections}>
      {tiles.map((tile) => {
        const content = (
          <>
            <div className="tile-img">
              <img src={tile.image!.url} alt={tr(tile, 'title') ?? ''} loading="lazy" />
            </div>
            {tr(tile, 'eyebrow') && <span className="tile-over">{tr(tile, 'eyebrow')}</span>}
            {tr(tile, 'title') && <span className="ttl tile-title">{tr(tile, 'title')}</span>}
            {tr(tile, 'linkLabel') && <span className="dlink">– {tr(tile, 'linkLabel')} –</span>}
          </>
        )
        return tile.linkUrl ? (
          <SmartLink key={tile.id} to={tile.linkUrl} className="tile">
            {content}
          </SmartLink>
        ) : (
          <div key={tile.id} className="tile">
            {content}
          </div>
        )
      })}
    </section>
  )
}

// Half image, half carousel of the products in the chosen category or collection ("Perfumes for Winter").
export function FeaturedSection({ section }: { section: HomeSection }) {
  const { t, tr } = useI18n()
  const rail = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const products = section.products
  if (products.length === 0 && !section.image) return null
  const scroll = (direction: number) => rail.current?.scrollBy({ left: direction * rail.current.clientWidth * 0.6, behavior: 'smooth' })
  const onScroll = () => {
    const element = rail.current
    if (!element || products.length === 0) return
    const next = Math.round(element.scrollLeft / (element.scrollWidth / products.length))
    setIndex(Math.max(0, Math.min(products.length - 1, next)))
  }
  return (
    <section className="ctn" aria-labelledby={`s${section.id}`}>
      <div className="look">
        <div className="look-img">{section.image && <img src={section.image.url} alt={tr(section, 'title') ?? ''} loading="lazy" />}</div>
        <div className="look-panel">
          {tr(section, 'eyebrow') && <span className="cap-over">{tr(section, 'eyebrow')}</span>}
          {tr(section, 'title') && (
            <h2 id={`s${section.id}`} className="ttl sec-title">
              {tr(section, 'title')}
            </h2>
          )}
          <span className="tick" aria-hidden="true" />
          {products.length > 0 && (
            <div className="look-wrap">
              <div ref={rail} className="look-rail" onScroll={onScroll}>
                {products.map((product) => (
                  <div key={product.id} className="look-item">
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>
              {products.length > 1 && (
                <>
                  <button className="rail-btn rail-prev" aria-label={t.home.prevFragrance} onClick={() => scroll(-1)}>
                    <Icon name="left" size={14} />
                  </button>
                  <button className="rail-btn rail-next" aria-label={t.home.nextFragrance} onClick={() => scroll(1)}>
                    <Icon name="right" size={14} />
                  </button>
                </>
              )}
            </div>
          )}
          {products.length > 1 && (
            <div className="dashes dashes-ink look-dots" aria-hidden="true">
              {products.map((product, dotIndex) => (
                <span key={product.id} className={`dash${dotIndex === index ? ' on' : ''}`} />
              ))}
            </div>
          )}
          {section.linkUrl && (
            <SmartLink to={section.linkUrl} className="btn-out">
              {tr(section, 'linkLabel') || t.home.discoverCollection}
            </SmartLink>
          )}
        </div>
      </div>
    </section>
  )
}

function EditorialBody({ section }: { section: HomeSection }) {
  const { tr } = useI18n()
  return (
    <>
      {tr(section, 'title') && (
        <h2 id={`s${section.id}`} className="ttl sec-title">
          {tr(section, 'title')}
        </h2>
      )}
      <Paragraphs text={tr(section, 'body')} />
      {section.image && (
        <div className="edit-fig">
          <img src={section.image.url} alt={tr(section, 'title') ?? ''} loading="lazy" />
          {tr(section, 'eyebrow') && (
            <div className="cap-box cap-small">
              <span className="ttl">{tr(section, 'eyebrow')}</span>
            </div>
          )}
        </div>
      )}
      <DashLink url={section.linkUrl} label={tr(section, 'linkLabel')} className="mt-s" />
    </>
  )
}

export function EditorialSection({ section }: { section: HomeSection }) {
  return (
    <section className="ctn sec intro" aria-labelledby={`s${section.id}`}>
      <EditorialBody section={section} />
    </section>
  )
}

// The gift section: editorial block followed by the gift packages offered at checkout.
export function GiftsSection({ section, packages }: { section: HomeSection; packages: GiftPackage[] }) {
  const { tr } = useI18n()
  return (
    <section id="gift" className="ctn sec intro" aria-labelledby={`s${section.id}`}>
      <EditorialBody section={section} />
      {packages.length > 0 && (
        <div className="opts">
          {packages.map((gift) => (
            <div key={gift.id}>
              <span className="ttl opt-name">{tr(gift, 'name')}</span>
              {gift.description && <span className="muted opt-desc">{tr(gift, 'description')}</span>}
              <span className="acc">+ {money(gift.price)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export function ServicesSection({ section }: { section: HomeSection }) {
  const { t, tr } = useI18n()
  if (section.items.length === 0) return null
  return (
    <section className="ctn svc-wrap" aria-label={tr(section, 'title') ?? t.home.services}>
      <div className="svc">
        {section.items.map((item) => (
          <div key={item.id}>
            {isIconName(item.eyebrow) && <Icon name={item.eyebrow} size={26} />}
            {tr(item, 'title') && <span className="ttl svc-title">{tr(item, 'title')}</span>}
            {tr(item, 'body') && <span className="muted svc-body">{tr(item, 'body')}</span>}
            <DashLink url={item.linkUrl} label={tr(item, 'linkLabel')} />
          </div>
        ))}
      </div>
    </section>
  )
}
