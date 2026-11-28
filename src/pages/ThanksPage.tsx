import { useEffect, useState } from 'react'
import { LogoStack } from '../components/Logo'
import { useI18n } from '../i18n'
import { api } from '../lib/api'
import { money } from '../lib/format'
import { Link } from '../lib/router'
import type { Order } from '../lib/types'
import { LAST_ORDER_KEY } from './CheckoutPage'

function readSessionOrders(): Order[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as Order[]) : []
  } catch {
    return []
  }
}

export function ThanksPage() {
  const { t, tr } = useI18n()
  const [orders, setOrders] = useState<Order[]>(() => readSessionOrders())

  useEffect(() => {
    const savedIds = new Set(readSessionOrders().map((order) => order.id))
    api<Order[]>('/orders/my?limit=10')
      .then((fresh) => {
        if (!fresh.length) return
        if (savedIds.size > 0) {
          const matched = fresh.filter((order) => savedIds.has(order.id))
          if (matched.length) {
            setOrders(matched)
            return
          }
        }
        setOrders([fresh[0]])
      })
      .catch(() => undefined)
  }, [])

  const first = orders[0]
  return (
    <section className="ctn intro thanks">
      <LogoStack className="thanks-logo" />
      <h1 className="ttl page-title">{t.thanks.title(first ? first.fullName.split(' ')[0] : null)}</h1>
      <p className="intro-p">{t.thanks.body(first ? first.phone : null)}</p>
      <p className="muted small">{t.thanks.savedBrowser}</p>
      <div className="thanks-orders">
        {orders.map((order) => (
          <div key={order.id} className="order-row">
            <span>
              <span>{t.account.order(order.id)}</span>
              <span className="muted small">
                {t.thanks.fragrances(order.items.reduce((sum, item) => sum + item.quantity, 0))} ·{' '}
                {order.fulfillmentType === 'PICKUP' ? t.common.pickup : t.common.delivery}
                {order.giftPackageName ? ` · ${tr(order, 'giftPackageName')}` : ''}
              </span>
            </span>
            <span className="row-gap">
              <span className={`status st-${order.status.toLowerCase()}`}>{t.status[order.status]}</span>
              <span>{money(order.total)}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="row-gap wrap center">
        <Link to="/account" className="btn-out">
          {t.thanks.viewOrders}
        </Link>
        <Link to="/shop" className="btn-out">
          {t.common.continueShopping}
        </Link>
      </div>
      <p className="muted small mt-s">
        {t.thanks.questions}{' '}
        <a href="https://www.instagram.com/gladius_fragrance/" target="_blank" rel="noopener noreferrer" className="ulink">
          {t.thanks.messageUs}
        </a>
      </p>
    </section>
  )
}
