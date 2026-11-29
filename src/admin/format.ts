import { getLocale } from '../i18n'
import type { OrderStatus } from '../lib/types'
import type { AdminKey } from './i18n'
import type { AdminCategory, InvoiceStatus, LedgerSource, ReturnReason } from './types'

// Labels are admin text keys: show them with a(ORDER_STATUS[status].label).
export const ORDER_STATUS: Record<OrderStatus, { label: AdminKey; tone: 'amber' | 'blue' | 'green' | 'neutral' }> = {
  PENDING: { label: 'Awaiting call', tone: 'amber' },
  CONFIRMED: { label: 'Confirmed', tone: 'blue' },
  COMPLETED: { label: 'Completed', tone: 'green' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
}

export function tmt(value: string | number) {
  const amount = typeof value === 'string' ? Number(value) : value
  return `${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} TMT`
}

// Browsers ship little Turkmen date data, so Turkmen months are spelled out here.
const TK_MONTHS = ['ýan', 'few', 'mar', 'apr', 'maý', 'iýun', 'iýul', 'awg', 'sen', 'okt', 'noý', 'dek']
const pad = (n: number) => String(n).padStart(2, '0')

export function dateTime(iso: string) {
  const date = new Date(iso)
  const locale = getLocale()
  if (locale === 'tk') return `${date.getDate()} ${TK_MONTHS[date.getMonth()]}, ${pad(date.getHours())}:${pad(date.getMinutes())}`
  return date.toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function shortDate(iso: string) {
  const date = new Date(iso)
  const locale = getLocale()
  if (locale === 'tk') return `${date.getDate()} ${TK_MONTHS[date.getMonth()]} ${date.getFullYear()}`
  return date.toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const LOW_STOCK_ML = 60

export function flattenCategories(list: AdminCategory[]): AdminCategory[] {
  return list.flatMap((category) => [category, ...(category.children ?? []).map((child) => ({ ...child, name: `${category.name} › ${child.name}` }))])
}

export const INVOICE_STATUS: Record<InvoiceStatus, { label: AdminKey; tone: 'amber' | 'green' | 'neutral' }> = {
  DRAFT: { label: 'Draft', tone: 'amber' },
  POSTED: { label: 'Posted', tone: 'green' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
}

export const RETURN_REASON: Record<ReturnReason, AdminKey> = {
  DEFECT: 'Defect',
  NOT_FIT: 'Did not suit',
  OUR_MISTAKE: 'Our mistake',
  OTHER: 'Other reason',
}

export const LEDGER_SOURCE: Record<LedgerSource, AdminKey> = {
  INVOICE: 'Purchase',
  RETURN: 'Return',
  PAYMENT: 'Payment',
  EXPENSE: 'Expense',
  REGISTER_OPENING: 'Opening balance',
}

export function ml(value: number) {
  return `${value.toLocaleString('en-US')} ml`
}

// Signed money: "+120 TMT" / "−50 TMT" for journals and statements.
export function signedTmt(value: string | number) {
  const amount = typeof value === 'string' ? Number(value) : value
  if (amount === 0) return tmt(0)
  return `${amount > 0 ? '+' : '−'}${tmt(Math.abs(amount))}`
}

// The API sends dates as ISO strings; inputs of type "date" need YYYY-MM-DD.
export function todayInput() {
  const now = new Date()
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
