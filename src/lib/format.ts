import type { Product, Variant } from './types'

export function money(value: string | number) {
  const amount = typeof value === 'string' ? Number(value) : value
  const digits = Number.isInteger(amount) ? 0 : 2
  return `${amount.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 })} TMT`
}

export function cheapestVariant(product: Product): Variant | undefined {
  return [...product.variants].sort((a, b) => Number(a.price) - Number(b.price))[0]
}

export function pricePerMl(variant: Variant | undefined) {
  if (!variant) return null
  return Math.round((Number(variant.price) / variant.ml) * 100) / 100
}

export function fromPrice(product: Product) {
  const cheapest = cheapestVariant(product)
  return cheapest ? `From ${money(cheapest.price)}` : ''
}

export function perMlLabel(product: Product) {
  const perMl = pricePerMl(product.variants[0])
  return perMl === null ? '' : `${money(perMl)} / ml`
}

// The Gladius bottle each size is refilled into.
export function bottleName(ml: number) {
  if (ml <= 20) return 'Travel spray'
  if (ml <= 30) return 'Round flacon'
  if (ml <= 50) return 'Square flacon'
  return 'Flacon'
}

export function bottleDetail(ml: number) {
  if (ml <= 30) return 'gold cap'
  if (ml <= 50) return 'wooden cap'
  return ''
}

export function isSoldOut(product: Product) {
  return product.variants.length === 0 || product.variants.every((variant) => !variant.available)
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const STATUS_LABEL = {
  PENDING: 'Awaiting confirmation',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
} as const
