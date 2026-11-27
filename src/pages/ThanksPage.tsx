import { LogoStack } from '../components/Logo'
import { money, STATUS_LABEL } from '../lib/format'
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
  const orders = readOrders()
  const first = orders[0]
  return (
    <section className="ctn intro thanks">
      <LogoStack className="thanks-logo" />
      <h1 className="ttl page-title">Thank you{first ? `, ${first.fullName.split(' ')[0]}` : ''}</h1>
      <p className="intro-p">
        We have your order{first ? ` and will call you on ${first.phone}` : ''} to confirm it and the delivery fee. Then we decant, label and wrap.
      </p>
      <div className="thanks-orders">
        {orders.map((order) => (
          <div key={order.id} className="order-row">
            <span>
              <span>Order #{order.id}</span>
              <span className="muted small">
                {order.items.reduce((sum, item) => sum + item.quantity, 0)} fragrances · {order.fulfillmentType === 'PICKUP' ? 'Boutique pickup' : 'Delivery'}
                {order.giftPackageName ? ` · ${order.giftPackageName}` : ''}
              </span>
            </span>
            <span className="row-gap">
              <span className={`status st-${order.status.toLowerCase()}`}>{STATUS_LABEL[order.status]}</span>
              <span>{money(order.total)}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="row-gap wrap center">
        <Link to="/shop" className="btn-out">
          Continue shopping
        </Link>
        <Link to={user ? '/account' : '/account?tab=register'} className="btn-out">
          {user ? 'View my orders' : 'Create an account'}
        </Link>
      </div>
      <p className="muted small mt-s">
        Questions about your order?{' '}
        <a href="https://www.instagram.com/gladius_fragrance/" target="_blank" rel="noopener noreferrer" className="ulink">
          Message us on Instagram
        </a>
      </p>
    </section>
  )
}
