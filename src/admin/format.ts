import type { OrderStatus } from '../lib/types'

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: 'amber' | 'blue' | 'green' | 'neutral' }> = {
  PENDING: { label: 'Awaiting call', tone: 'amber' },
  CONFIRMED: { label: 'Confirmed', tone: 'blue' },
  COMPLETED: { label: 'Completed', tone: 'green' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
}

export function tmt(value: string | number) {
  const amount = typeof value === 'string' ? Number(value) : value
  return `${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} TMT`
}

export function dateTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const LOW_STOCK_ML = 60
