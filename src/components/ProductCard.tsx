import { fromPrice, isSoldOut, perMlLabel } from '../lib/format'
import { Link } from '../lib/router'
import type { Product } from '../lib/types'
import { RefillBottle } from './RefillBottle'

// A product shown by its original bottle; on hover, its second photo or the Gladius bottle it is refilled into.
export function ProductCard({ product, showPrice = false }: { product: Product; showPrice?: boolean }) {
  const [first, second] = product.images
  const soldOut = isSoldOut(product)
  return (
    <article className="pc-wrap">
      <Link to={`/products/${product.slug}`} className="pc" aria-label={`${product.name}${product.brand ? ` by ${product.brand}` : ''}, ${fromPrice(product)}`}>
        <div className="pc-img">
          {first ? (
            <img className="pc-a pc-photo" src={first.url} alt="" loading="lazy" />
          ) : (
            <div className="pc-a pc-art">
              <RefillBottle ml={30} title={product.name} />
            </div>
          )}
          {second ? (
            <img className="pc-b pc-photo" src={second.url} alt="" loading="lazy" />
          ) : (
            <div className="pc-b pc-art">
              <RefillBottle ml={30} title={product.name} />
            </div>
          )}
          {soldOut && <span className="pc-tag">Sold out</span>}
        </div>
        <span className="pc-name">{product.name}</span>
        {product.brand && <span className="pc-sub">{product.brand}</span>}
        {showPrice && (
          <span className="pc-price">
            {fromPrice(product)} · {perMlLabel(product)}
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
