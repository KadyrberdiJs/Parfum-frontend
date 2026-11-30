import { useI18n } from '../i18n'
import { activeDiscount, isSoldOut, originalPriceLabel, priceLabel } from '../lib/format'
import { cardSrc } from '../lib/images'
import { Link } from '../lib/router'
import type { Product } from '../lib/types'
import { RefillBottle } from './RefillBottle'

// A product shown by its original bottle; on hover, its second photo when it has one.
export function ProductCard({ product, showPrice = false }: { product: Product; showPrice?: boolean }) {
  const { t } = useI18n()
  const name = product.name
  const [first, second] = product.images
  const price = priceLabel(product, t)
  const originalPrice = originalPriceLabel(product, t)
  const discount = activeDiscount(product)
  const soldOut = isSoldOut(product)
  return (
    <article className="pc-wrap">
      <Link to={`/products/${product.slug}`} className={`pc${soldOut ? ' is-sold-out' : ''}`} aria-label={t.card.aria(name, product.brand, price)}>
        <div className={`pc-img${second ? ' has-hover' : ''}`}>
          {first ? (
            <img className="pc-a pc-photo" src={cardSrc(first)} alt="" loading="lazy" />
          ) : (
            <div className="pc-a pc-art">
              <RefillBottle ml={30} title={name} />
            </div>
          )}
          {second && <img className="pc-b pc-photo" src={cardSrc(second)} alt="" loading="lazy" />}
          {soldOut ? <span className="pc-tag">{t.card.soldOut}</span> : discount ? <span className="pc-tag pc-tag-sale">-{discount}%</span> : null}
        </div>
        <span className="pc-name">{name}</span>
        {product.brand && <span className="pc-sub">{product.brand}</span>}
        {showPrice && (
          <span className="pc-price">
            {originalPrice && <span className="price-old">{originalPrice}</span>}
            <span className={originalPrice ? 'price-sale' : undefined}>{price}</span>
          </span>
        )}
      </Link>
    </article>
  )
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="pc-wrap" aria-hidden="true">
          <div className="pc-img skeleton" />
          <span className="skeleton-line" />
          <span className="skeleton-line short" />
        </div>
      ))}
    </>
  )
}
