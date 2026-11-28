import { LogoStack } from '../components/Logo'
import { useI18n } from '../i18n'
import { money } from '../lib/format'
import { Link } from '../lib/router'
import type { Order } from '../lib/types'
import { useAuth } from '../state/auth'
import { LAST_ORDER_KEY } from './CheckoutPage'

function readOrders(): Order[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as Order[]) : []
  } catch {
    return []
  }
}

export function ThanksPage() {
  const { user } = useAuth()
  const { t, tr } = useI18n()
  const orders = readOrders()
  const first = orders[0]
  return (
    <section className="ctn intro thanks">
      <LogoStack className="thanks-logo" />
      <h1 className="ttl page-title">{t.thanks.title(first ? first.fullName.split(' ')[0] : null)}</h1>
      <p className="intro-p">{t.thanks.body(first ? first.phone : null)}</p>
      <div className="thanks-orders">
        {orders.map((order) => (
          <div key={order.id} className="order-row">
            <span>
              <span>{t.account.order(order.id)}</span>
              <span className="muted small">
                {t.thanks.fragrances(order.items.reduce((sum, item) => sum + item.quantity, 0))} · {order.fulfillmentType === 'PICKUP' ? t.common.pickup : t.common.delivery}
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
        <Link to="/shop" className="btn-out">
          {t.common.continueShopping}
        </Link>
        <Link to={user ? '/account' : '/account?tab=register'} className="btn-out">
          {user ? t.thanks.viewOrders : t.thanks.createAccount}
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
