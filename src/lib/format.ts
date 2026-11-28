import type { Messages } from '../i18n'
import type { Product, Variant } from './types'

export function money(value: string | number) {
  const amount = typeof value === 'string' ? Number(value) : value
  const digits = Number.isInteger(amount) ? 0 : 2
  return `${amount.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 })} TMT`
}

export function effectivePrice(variant: Variant): string {
  return variant.finalPrice ?? variant.price
}

export function activeDiscount(product: Product): number | null {
  const percent = product.activeDiscountPercent
  return percent && percent > 0 ? percent : null
}

export function cheapestVariant(product: Product): Variant | undefined {
  return [...product.variants].sort((a, b) => Number(effectivePrice(a)) - Number(effectivePrice(b)))[0]
}

// The representative variant shown in listings: 10 ml refill, or the cheapest size when no 10 ml exists.
export function listingVariant(product: Product): { variant: Variant; isTenMl: boolean } | null {
  const tenMl = product.variants.find((variant) => variant.ml === 10)
  if (tenMl) return { variant: tenMl, isTenMl: true }
  const cheapest = cheapestVariant(product)
  return cheapest ? { variant: cheapest, isTenMl: false } : null
}

export function priceLabel(product: Product, t: Messages) {
  const picked = listingVariant(product)
  if (!picked) return ''
  const formatted = money(effectivePrice(picked.variant))
  return picked.isTenMl ? t.price.perTenMl(formatted) : t.price.from(formatted)
}

export function originalPriceLabel(product: Product, t: Messages): string | null {
  if (!activeDiscount(product)) return null
  const picked = listingVariant(product)
  if (!picked) return null
  const formatted = money(picked.variant.price)
  return picked.isTenMl ? t.price.perTenMl(formatted) : t.price.from(formatted)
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
  if (product.inStock === false) return true
  return product.variants.length === 0 || product.variants.every((variant) => !variant.available)
}
