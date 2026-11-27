import { useEffect, useRef, useState, type FormEvent } from 'react'
import { RefillBottle } from '../components/RefillBottle'
import { api, ApiError } from '../lib/api'
import { bottleName, money } from '../lib/format'
import { Link, useRouter } from '../lib/router'
import type { GiftPackage, Order } from '../lib/types'
import { useAuth } from '../state/auth'
import { useCart } from '../state/cart'
import { useSite } from '../state/site'

const PHONE = /^\+?[0-9\s-]{6,20}$/
export const LAST_ORDER_KEY = 'gladius.lastOrders'

type Errors = Partial<Record<'fullName' | 'phone' | 'address' | 'form', string>>

export function CheckoutPage() {
  const { cart, reload, open: openBag } = useCart()
  const { user } = useAuth()
  const { home } = useSite()
  const { navigate } = useRouter()
  const packages: GiftPackage[] = home?.giftPackages ?? []

  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const prefilledUserRef = useRef(Boolean(user))
  const [phone, setPhone] = useState('')
  const [delivery, setDelivery] = useState(true)
  const [address, setAddress] = useState('')
  const [note, setNote] = useState('')
  const [giftId, setGiftId] = useState<number | null>(null)
  const [recipient, setRecipient] = useState('')
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (user && !prefilledUserRef.current) {
      prefilledUserRef.current = true
      setFullName((current) => current || user.fullName)
    }
  }, [user])

  const gift = packages.find((item) => item.id === giftId) ?? null
  const giftFee = gift ? Number(gift.price) : 0
  const total = Number(cart.total) + giftFee

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found: Errors = {}
    if (fullName.trim().length < 2) found.fullName = 'Please enter your full name.'
    if (!PHONE.test(phone.trim())) found.phone = 'Please enter a valid phone number, e.g. +993 61 234567.'
    if (delivery && !address.trim()) found.address = 'Please enter the address we should deliver to.'
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      const orders = await api<Order[]>('/orders', {
        method: 'POST',
        body: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          fulfillmentType: delivery ? 'DELIVERY' : 'PICKUP',
          address: delivery ? address.trim() : undefined,
          note: note.trim() || undefined,
          giftPackageId: gift?.id,
          giftRecipient: gift && recipient.trim() ? recipient.trim() : undefined,
          giftMessage: gift && message.trim() ? message.trim() : undefined,
        },
      })
      sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(orders))
      await reload()
      navigate('/order/thanks')
    } catch (error) {
      setErrors({ form: error instanceof ApiError ? error.message : 'Your order could not be placed. Please try again.' })
      await reload()
    } finally {
      setSubmitting(false)
    }
  }

  if (cart.items.length === 0)
    return (
      <section className="ctn sec intro">
        <h1 className="ttl page-title">Your bag is empty</h1>
        <p className="intro-p">Add a fragrance to your bag to check out.</p>
        <Link to="/shop" className="btn-out mt-m">
          Discover fragrances
        </Link>
      </section>
    )

  return (
    <section className="ctn page-pad checkout">
      <div className="co">
        <form onSubmit={submit} noValidate className="co-form">
          <div>
            <h1 className="ttl page-title left">Checkout</h1>
            {user ? (
              <p className="muted">Signed in as {user.fullName}. Your order will appear in your account.</p>
            ) : (
              <p className="muted">
                Checking out as a guest. <Link to="/account?next=/checkout" className="ulink">Sign in</Link> to follow your order in your account.
              </p>
            )}
          </div>

          <fieldset>
            <legend className="ttl"><span className="numeral">I</span>Your details</legend>
            <Field id="co-name" label="Full name" error={errors.fullName}>
              <input id="co-name" className={`inp${errors.fullName ? ' bad' : ''}`} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} aria-invalid={!!errors.fullName} aria-describedby="co-name-err" />
            </Field>
            <Field id="co-phone" label="Phone number" error={errors.phone} hint="We will call this number to confirm your order.">
              <input id="co-phone" className={`inp${errors.phone ? ' bad' : ''}`} type="tel" inputMode="tel" autoComplete="tel" placeholder="+993 6X XX XX XX" value={phone} onChange={(event) => setPhone(event.target.value)} aria-invalid={!!errors.phone} aria-describedby="co-phone-err" />
            </Field>
          </fieldset>

          <fieldset>
            <legend className="ttl"><span className="numeral">II</span>How you receive it</legend>
            <div className="radios">
              <label className={`radio-card${delivery ? ' on' : ''}`}>
                <input type="radio" name="fulfilment" checked={delivery} onChange={() => setDelivery(true)} />
                <span>
                  <span>Delivery</span>
                  <span className="muted small">To your door. The fee is confirmed when we call.</span>
                </span>
              </label>
              <label className={`radio-card${!delivery ? ' on' : ''}`}>
                <input type="radio" name="fulfilment" checked={!delivery} onChange={() => setDelivery(false)} />
                <span>
                  <span>Boutique pickup</span>
                  <span className="muted small">Collect it from Gladius. Free.</span>
                </span>
              </label>
            </div>
            {delivery && (
              <Field id="co-addr" label="Delivery address" error={errors.address}>
                <textarea id="co-addr" className={`inp${errors.address ? ' bad' : ''}`} autoComplete="street-address" rows={2} maxLength={300} value={address} onChange={(event) => setAddress(event.target.value)} aria-invalid={!!errors.address} aria-describedby="co-addr-err" />
              </Field>
            )}
          </fieldset>

          {packages.length > 0 && (
            <fieldset>
              <legend className="ttl"><span className="numeral">III</span>Gift wrapping</legend>
              <div className="gift-list" role="radiogroup">
                <label className={`gift-opt${giftId === null ? ' on' : ''}`}>
                  <input type="radio" name="gift" checked={giftId === null} onChange={() => setGiftId(null)} />
                  <span className="gift-text">
                    <span className="row-between"><span>No gift wrapping</span><span className="acc small">Included</span></span>
                    <span className="muted small">Your refill, hand-labelled with the fragrance name.</span>
                  </span>
                </label>
                {packages.map((item) => (
                  <label key={item.id} className={`gift-opt${giftId === item.id ? ' on' : ''}`}>
                    <input type="radio" name="gift" checked={giftId === item.id} onChange={() => setGiftId(item.id)} />
                    {item.image && <img src={item.image.url} alt="" className="gift-thumb" />}
                    <span className="gift-text">
                      <span className="row-between"><span>{item.name}</span><span className="acc small">+ {money(item.price)}</span></span>
                      {item.description && <span className="muted small">{item.description}</span>}
                    </span>
                  </label>
                ))}
              </div>
              {gift && (
                <>
                  <Field id="co-recipient" label="Their name, for the label">
                    <input id="co-recipient" className="inp" maxLength={60} placeholder="for …" value={recipient} onChange={(event) => setRecipient(event.target.value)} />
                  </Field>
                  <Field id="co-message" label="Your message for the card (optional)" hint={`${message.length} / 300`}>
                    <textarea id="co-message" className="inp" rows={2} maxLength={300} value={message} onChange={(event) => setMessage(event.target.value)} />
                  </Field>
                </>
              )}
            </fieldset>
          )}

          <fieldset>
            <legend className="ttl"><span className="numeral">{packages.length ? 'IV' : 'III'}</span>A note for us <span className="muted small">(optional)</span></legend>
            <Field id="co-note" label="Note">
              <textarea id="co-note" className="inp" rows={2} maxLength={500} placeholder="A preferred time to call, delivery instructions…" value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
          </fieldset>

          <div className="co-submit">
            {errors.form && <p className="err" role="alert">{errors.form}</p>}
            <button type="submit" className="btn-cart" disabled={submitting || cart.hasAvailabilityIssues}>
              {submitting ? 'Placing your order…' : `Place order — ${money(total)}`}
            </button>
            <p className="muted small center">No payment is taken online. You pay on delivery or at pickup.</p>
          </div>
        </form>

        <aside className="co-sum" aria-labelledby="summary">
          <h2 id="summary" className="ttl">Order summary</h2>
          {cart.items.map((line) => (
            <div key={line.id} className="sum-line">
              <span className="sum-img">{line.imageUrl ? <img src={line.imageUrl} alt="" /> : <RefillBottle ml={line.ml} title={line.productName} />}</span>
              <span className="sum-text">
                <span>{line.productName}</span>
                {line.brand && <span className="acc small">{line.brand}</span>}
                <span className="muted small">{line.ml} ml {bottleName(line.ml).toLowerCase()} × {line.quantity}</span>
                {!line.available && (
                  <span className="err small">
                    Not enough left —{' '}
                    <button type="button" className="ulink small" onClick={openBag}>
                      adjust your bag
                    </button>
                    .
                  </span>
                )}
              </span>
              <span className="small">{money(line.lineTotal)}</span>
            </div>
          ))}
          <div className="sum-totals">
            <div className="row-between"><span className="muted">Fragrances</span><span>{money(cart.total)}</span></div>
            {gift && <div className="row-between"><span className="muted">{gift.name}</span><span>{money(gift.price)}</span></div>}
            <div className="row-between"><span className="muted">{delivery ? 'Delivery' : 'Pickup'}</span><span>{delivery ? 'Confirmed by phone' : 'Free'}</span></div>
          </div>
          <div className="row-between sum-total"><span>Total</span><span className="big">{money(total)}</span></div>
        </aside>
      </div>
    </section>
  )
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <span id={`${id}-err`} className="err small">{error}</span>}
      {hint && !error && <span className="muted small">{hint}</span>}
    </div>
  )
}
