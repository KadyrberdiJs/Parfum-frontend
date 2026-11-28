import { useEffect } from 'react'
import { useI18n } from '../i18n'
import { bottleName, money } from '../lib/format'
import { Link } from '../lib/router'
import { useCart } from '../state/cart'
import { useSite } from '../state/site'
import { Icon } from './Icon'
import { RefillBottle } from './RefillBottle'

export function CartDrawer() {
  const { cart, count, close, setQuantity, remove, busy, error, clearError } = useCart()
  const { home } = useSite()
  const { t } = useI18n()
  const c = t.cart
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
      <button className="scrim" aria-label={c.close} onClick={close} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="bag-title">
        <div className="drawer-head">
          <h2 id="bag-title" className="ttl">
            {c.title(count)}
          </h2>
          <button className="icon-btn" aria-label={c.close} onClick={close}>
            <Icon name="close" />
          </button>
        </div>

        {cart.items.length === 0 ? (
          <div className="drawer-empty">
            <p className="ttl">{c.empty}</p>
            <p className="muted">{c.emptyBody}</p>
            <Link to="/shop" className="btn-out" onClick={close}>
              {t.common.discoverFragrances}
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
                  <Link to={`/products/${line.productSlug}`} className="line-img" onClick={close} aria-label={c.view(line.productName)}>
                    {line.imageUrl ? <img src={line.imageUrl} alt="" /> : <RefillBottle ml={line.ml} title={line.productName} />}
                  </Link>
                  <div className="line-info">
                    <div className="line-top">
                      <span>
                        {line.productName}
                        {line.discountPercent ? <span className="sale-pill" style={{ marginLeft: 8 }}>-{line.discountPercent}%</span> : null}
                      </span>
                      <span className="price-stack small">
                        {line.discountPercent && line.originalLineTotal && <span className="price-old tiny">{money(line.originalLineTotal)}</span>}
                        <span className={line.discountPercent ? 'price-sale' : undefined}>{money(line.lineTotal)}</span>
                      </span>
                    </div>
                    {line.brand && <span className="acc small">{line.brand}</span>}
                    <span className="muted small">
                      {line.ml} {t.common.ml} · {bottleName(line.ml, t)} ·{' '}
                      {line.discountPercent && line.originalUnitPrice ? (
                        <>
                          <span className="price-old">{money(line.originalUnitPrice)}</span>{' '}
                          <span className="price-sale">{money(line.unitPrice)}</span>
                        </>
                      ) : (
                        money(line.unitPrice)
                      )}
                    </span>
                    {!line.available && <span className="err small">{c.notEnough}</span>}
                    <div className="line-actions">
                      <div className="stepper" role="group" aria-label={c.quantityOf(line.productName)}>
                        <button aria-label={c.decrease} disabled={busy || line.quantity <= 1} onClick={() => setQuantity(line.id, line.quantity - 1)}>
                          <Icon name="minus" size={14} />
                        </button>
                        <span aria-live="polite">{line.quantity}</span>
                        <button aria-label={c.increase} disabled={busy || line.remainingToAddMl < line.ml || line.quantity >= 99} onClick={() => setQuantity(line.id, line.quantity + 1)}>
                          <Icon name="plus" size={14} />
                        </button>
                      </div>
                      <button className="ulink small" disabled={busy} onClick={() => remove(line.id)}>
                        {c.remove}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {cheapestGift !== null && cheapestGift !== undefined && (
                <div className="gift-hint">
                  <Icon name="gift" size={22} />
                  <span>
                    <span className="ttl">{c.giftQuestion}</span>
                    <span className="muted small">{c.giftHint(money(cheapestGift))}</span>
                  </span>
                </div>
              )}
            </div>
            <div className="drawer-foot">
              {Number(cart.discountTotal) > 0 && (
                <div className="row-between small">
                  <span className="muted">{t.common.discount}</span>
                  <span className="price-sale">- {money(cart.discountTotal!)}</span>
                </div>
              )}
              <div className="row-between">
                <span>{c.subtotal}</span>
                <span className="big">{money(cart.total)}</span>
              </div>
              <p className="muted small">{c.feeNote}</p>
              <Link to="/checkout" className={`btn-cart${cart.hasAvailabilityIssues ? ' is-disabled' : ''}`} onClick={close} aria-disabled={cart.hasAvailabilityIssues}>
                {c.checkout}
              </Link>
              <button className="dlink center" onClick={close}>
                – {t.common.continueShopping} –
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}
