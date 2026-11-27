import { useEffect } from 'react'
import { bottleName, money } from '../lib/format'
import { Link } from '../lib/router'
import { useCart } from '../state/cart'
import { useSite } from '../state/site'
import { Icon } from './Icon'
import { RefillBottle } from './RefillBottle'

export function CartDrawer() {
  const { cart, count, close, setQuantity, remove, busy, error, clearError } = useCart()
  const { home } = useSite()
  const cheapestGift = home?.giftPackages.reduce<number | null>((min, gift) => {
    const price = Number(gift.price)
    return min === null || price < min ? price : min
  }, null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      clearError()
    }
  }, [close, clearError])

  return (
    <>
      <button className="scrim" aria-label="Close bag" onClick={close} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="bag-title">
        <div className="drawer-head">
          <h2 id="bag-title" className="ttl">
            Your Bag ({count})
          </h2>
          <button className="icon-btn" aria-label="Close bag" onClick={close}>
            <Icon name="close" />
          </button>
        </div>

        {cart.items.length === 0 ? (
          <div className="drawer-empty">
            <p className="ttl">Your bag is empty</p>
            <p className="muted">Find your fragrance — we refill it by the millilitre.</p>
            <Link to="/shop" className="btn-out" onClick={close}>
              Discover fragrances
            </Link>
          </div>
        ) : (
          <>
            <div className="drawer-body">
              {error && (
                <p className="err" role="alert">
                  {error}
                </p>
              )}
              {cart.items.map((line) => (
                <div key={line.id} className={`line${line.available ? '' : ' line-off'}`}>
                  <Link to={`/products/${line.productSlug}`} className="line-img" onClick={close} aria-label={`View ${line.productName}`}>
                    {line.imageUrl ? <img src={line.imageUrl} alt="" /> : <RefillBottle ml={line.ml} title={line.productName} />}
                  </Link>
                  <div className="line-info">
                    <div className="line-top">
                      <span>{line.productName}</span>
                      <span className="small">{money(line.lineTotal)}</span>
                    </div>
                    {line.brand && <span className="acc small">{line.brand}</span>}
                    <span className="muted small">
                      {line.ml} ml · {bottleName(line.ml)} · {money(line.unitPrice)}
                    </span>
                    {!line.available && <span className="err small">Not enough left — lower the quantity or remove it.</span>}
                    <div className="line-actions">
                      <div className="stepper" role="group" aria-label={`Quantity of ${line.productName}`}>
                        <button aria-label="Decrease quantity" disabled={busy || line.quantity <= 1} onClick={() => setQuantity(line.id, line.quantity - 1)}>
                          <Icon name="minus" size={14} />
                        </button>
                        <span aria-live="polite">{line.quantity}</span>
                        <button aria-label="Increase quantity" disabled={busy || line.remainingToAddMl < line.ml || line.quantity >= 99} onClick={() => setQuantity(line.id, line.quantity + 1)}>
                          <Icon name="plus" size={14} />
                        </button>
                      </div>
                      <button className="ulink small" disabled={busy} onClick={() => remove(line.id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {cheapestGift !== null && cheapestGift !== undefined && (
                <div className="gift-hint">
                  <Icon name="gift" size={22} />
                  <span>
                    <span className="ttl">Is it a gift?</span>
                    <span className="muted small">Add gift wrapping at checkout — from {money(cheapestGift)}.</span>
                  </span>
                </div>
              )}
            </div>
            <div className="drawer-foot">
              <div className="row-between">
                <span>Subtotal</span>
                <span className="big">{money(cart.total)}</span>
              </div>
              <p className="muted small">Delivery fee is confirmed when we call. Pickup is free. No payment online.</p>
              <Link to="/checkout" className={`btn-cart${cart.hasAvailabilityIssues ? ' is-disabled' : ''}`} onClick={close} aria-disabled={cart.hasAvailabilityIssues}>
                Checkout
              </Link>
              <button className="dlink center" onClick={close}>
                – Continue shopping –
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}
