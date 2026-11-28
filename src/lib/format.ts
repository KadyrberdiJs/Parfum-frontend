import type { Messages } from '../i18n'
import type { Product, Variant } from './types'

export function money(value: string | number) {
  const amount = typeof value === 'string' ? Number(value) : value
  const digits = Number.isInteger(amount) ? 0 : 2
  return `${amount.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 })} TMT`
}

export function cheapestVariant(product: Product): Variant | undefined {
  return [...product.variants].sort((a, b) => Number(a.price) - Number(b.price))[0]
}

// The price shown in listings: the 10 ml refill, or the cheapest size when a product has no 10 ml.
export function priceLabel(product: Product, t: Messages) {
  const tenMl = product.variants.find((variant) => variant.ml === 10)
  if (tenMl) return t.price.perTenMl(money(tenMl.price))
  const cheapest = cheapestVariant(product)
  return cheapest ? t.price.from(money(cheapest.price)) : ''
}

// The Gladius bottle each size is refilled into.
export function bottleName(ml: number, t: Messages) {
  if (ml <= 20) return t.bottle.travelSpray
  if (ml <= 30) return t.bottle.roundFlacon
  if (ml <= 50) return t.bottle.squareFlacon
  return t.bottle.flacon
}

export function bottleDetail(ml: number, t: Messages) {
  if (ml <= 30) return t.bottle.goldCap
  if (ml <= 50) return t.bottle.woodenCap
  return ''
}

export function isSoldOut(product: Product) {
  return product.variants.length === 0 || product.variants.every((variant) => !variant.available)
}
