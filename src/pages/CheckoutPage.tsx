import { useEffect, useRef, useState, type FormEvent } from 'react'
import { RefillBottle } from '../components/RefillBottle'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'
import { bottleName, money } from '../lib/format'
import { cardSrc } from '../lib/images'
import { Link, useRouter } from '../lib/router'
import type { GiftPackage, Order } from '../lib/types'
import { useAuth } from '../state/auth'
import { useCart } from '../state/cart'
import { useSite } from '../state/site'

const PHONE = /^\+?[0-9\s-]{6,20}$/
export const LAST_ORDER_KEY = 'gladius.lastOrders'

type FieldKey = 'fullName' | 'phone' | 'address' | 'giftRecipient' | 'giftMessage' | 'note'
type FieldErrors = Partial<Record<FieldKey, string>>

const FIELD_PATTERNS: Array<[FieldKey, RegExp]> = [
  ['fullName', /fullName|полное имя|doly at/i],
  ['phone', /phone|телефон|telefon/i],
  ['address', /address|адрес|salgy/i],
  ['giftRecipient', /giftRecipient|получател|alyjy/i],
  ['giftMessage', /giftMessage|открытк|kart/i],
  ['note', /\bnote\b|комментар|bellik/i],
]

const FIELD_INPUT_IDS: Record<FieldKey, string> = {
  fullName: 'co-name',
  phone: 'co-phone',
  address: 'co-addr',
  giftRecipient: 'co-recipient',
  giftMessage: 'co-message',
  note: 'co-note',
}

function mapServerErrors(messages: string[]): FieldErrors {
  const mapped: FieldErrors = {}
  for (const message of messages) {
    const match = FIELD_PATTERNS.find(([, pattern]) => pattern.test(message))
    if (match && !mapped[match[0]]) mapped[match[0]] = message
  }
  return mapped
}

export function CheckoutPage() {
  const { cart, reload, open: openBag } = useCart()
  const { user } = useAuth()
  const { home } = useSite()
  const { navigate } = useRouter()
  const { t, tr } = useI18n()
  const c = t.checkout
  const packages: GiftPackage[] = home?.giftPackages ?? []

  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const prefilledUserRef = useRef(Boolean(user))
  const errorBannerRef = useRef<HTMLDivElement | null>(null)
  const [phone, setPhone] = useState('')
  const [delivery, setDelivery] = useState(true)
  const [address, setAddress] = useState('')
  const [note, setNote] = useState('')
  const [giftId, setGiftId] = useState<number | null>(null)
  const [recipient, setRecipient] = useState('')
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formErrors, setFormErrors] = useState<string[]>([])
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

  const clearFieldError = (field: FieldKey) => {
    if (!errors[field]) return
    setErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const focusFirstError = (fieldErrors: FieldErrors) => {
    const firstKey = (Object.keys(FIELD_INPUT_IDS) as FieldKey[]).find((key) => fieldErrors[key])
    requestAnimationFrame(() => {
      if (firstKey) {
        const element = document.getElementById(FIELD_INPUT_IDS[firstKey])
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' })
          element.focus({ preventScroll: true })
          return
        }
      }
      errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found: FieldErrors = {}
    if (fullName.trim().length < 2) found.fullName = c.nameError
    if (!PHONE.test(phone.trim())) found.phone = c.phoneError
    if (delivery && !address.trim()) found.address = c.addressError

    if (Object.keys(found).length > 0) {
      setErrors(found)
      setFormErrors(Object.values(found).filter((item): item is string => Boolean(item)))
      focusFirstError(found)
      return
    }

    setErrors({})
    setFormErrors([])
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
      const messages = error instanceof ApiError ? error.messages : [c.failed]
      const mapped = mapServerErrors(messages)
      setErrors(mapped)
      setFormErrors(messages)
      focusFirstError(mapped)
      await reload()
    } finally {
      setSubmitting(false)
    }
  }

  if (cart.items.length === 0)
    return (
      <section className="ctn sec intro">
        <h1 className="ttl page-title">{c.emptyTitle}</h1>
        <p className="intro-p">{c.emptyBody}</p>
        <Link to="/shop" className="btn-out mt-m">
          {t.common.discoverFragrances}
        </Link>
      </section>
    )

  return (
    <section className="ctn page-pad checkout">
      <div className="co">
        <form onSubmit={submit} noValidate className="co-form">
          <div className="co-head">
            <h1 className="ttl page-title left">{c.title}</h1>
            {user ? (
              <p className="muted">{c.signedInAs(user.fullName)}</p>
            ) : (
              <p className="muted">
                {c.guest}{' '}
                <Link to="/account?next=/checkout" className="ulink">
                  {c.optionalSignIn} {c.signIn}
                </Link>
              </p>
            )}
            <p className="small muted">{c.requiredHint}</p>
          </div>

          {formErrors.length > 0 && (
            <div ref={errorBannerRef} className="alert-err" role="alert" aria-live="assertive">
              <p className="alert-err-title">{c.fixErrorsTitle}</p>
              {formErrors.length === 1 ? (
                <p>{formErrors[0]}</p>
              ) : (
                <ul>
                  {formErrors.map((text, index) => (
                    <li key={index}>{text}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <fieldset className="co-card">
            <legend className="ttl">
              <span className="numeral">I</span>
              {c.details}
            </legend>
            <Field id="co-name" label={c.fullName} required error={errors.fullName}>
              <input
                id="co-name"
                className={`inp${errors.fullName ? ' bad' : ''}`}
                autoComplete="name"
                required
                placeholder={c.namePlaceholder}
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value)
                  clearFieldError('fullName')
                }}
                aria-invalid={!!errors.fullName}
                aria-describedby={errors.fullName ? 'co-name-err' : undefined}
              />
            </Field>
            <Field id="co-phone" label={c.phone} required error={errors.phone} hint={c.phoneHint}>
              <input
                id="co-phone"
                className={`inp${errors.phone ? ' bad' : ''}`}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                placeholder="+993 6X XX XX XX"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value)
                  clearFieldError('phone')
                }}
                aria-invalid={!!errors.phone}
                aria-describedby={errors.phone ? 'co-phone-err' : undefined}
              />
            </Field>
          </fieldset>

          <fieldset className="co-card">
            <legend className="ttl">
              <span className="numeral">II</span>
              {c.receive}
            </legend>
            <div className="radios">
              <label className={`radio-card${delivery ? ' on' : ''}`}>
                <input
                  type="radio"
                  name="fulfilment"
                  checked={delivery}
                  onChange={() => {
                    setDelivery(true)
                    clearFieldError('address')
                  }}
                />
                <span>
                  <span>{t.common.delivery}</span>
                  <span className="muted small">{c.deliveryHint}</span>
                </span>
              </label>
              <label className={`radio-card${!delivery ? ' on' : ''}`}>
                <input
                  type="radio"
                  name="fulfilment"
                  checked={!delivery}
                  onChange={() => {
                    setDelivery(false)
                    clearFieldError('address')
                  }}
                />
                <span>
                  <span>{t.common.pickup}</span>
                  <span className="muted small">{c.pickupHint}</span>
                </span>
              </label>
            </div>
            {delivery && (
              <Field id="co-addr" label={c.address} required error={errors.address}>
                <textarea
                  id="co-addr"
                  className={`inp${errors.address ? ' bad' : ''}`}
                  autoComplete="street-address"
                  required
                  rows={2}
                  maxLength={300}
                  placeholder={c.addressPlaceholder}
                  value={address}
                  onChange={(event) => {
                    setAddress(event.target.value)
                    clearFieldError('address')
                  }}
                  aria-invalid={!!errors.address}
                  aria-describedby={errors.address ? 'co-addr-err' : undefined}
                />
              </Field>
            )}
          </fieldset>

          {packages.length > 0 && (
            <fieldset className="co-card">
              <legend className="ttl">
                <span className="numeral">III</span>
                {c.giftWrapping}
              </legend>
              <div className="gift-list" role="radiogroup">
                <label className={`gift-opt${giftId === null ? ' on' : ''}`}>
                  <input type="radio" name="gift" checked={giftId === null} onChange={() => setGiftId(null)} />
                  <span className="gift-text">
                    <span className="row-between">
                      <span>{c.noGift}</span>
                      <span className="acc small">{c.included}</span>
                    </span>
                    <span className="muted small">{c.noGiftHint}</span>
                  </span>
                </label>
                {packages.map((item) => (
                  <label key={item.id} className={`gift-opt${giftId === item.id ? ' on' : ''}`}>
                    <input type="radio" name="gift" checked={giftId === item.id} onChange={() => setGiftId(item.id)} />
                    {item.image && <img src={cardSrc(item.image)} alt="" className="gift-thumb" />}
                    <span className="gift-text">
                      <span className="row-between">
                        <span>{tr(item, 'name')}</span>
                        <span className="acc small">+ {money(item.price)}</span>
                      </span>
                      {item.description && <span className="muted small">{tr(item, 'description')}</span>}
                    </span>
                  </label>
                ))}
              </div>
              {gift && (
                <>
                  <Field id="co-recipient" label={c.recipient} error={errors.giftRecipient}>
                    <input
                      id="co-recipient"
                      className={`inp${errors.giftRecipient ? ' bad' : ''}`}
                      maxLength={60}
                      placeholder={c.recipientPlaceholder}
                      value={recipient}
                      onChange={(event) => {
                        setRecipient(event.target.value)
                        clearFieldError('giftRecipient')
                      }}
                    />
                  </Field>
                  <Field id="co-message" label={c.message} error={errors.giftMessage} hint={`${message.length} / 300`}>
                    <textarea
                      id="co-message"
                      className={`inp${errors.giftMessage ? ' bad' : ''}`}
                      rows={2}
                      maxLength={300}
                      value={message}
                      onChange={(event) => {
                        setMessage(event.target.value)
                        clearFieldError('giftMessage')
                      }}
                    />
                  </Field>
                </>
              )}
            </fieldset>
          )}

          <fieldset className="co-card">
            <legend className="ttl">
              <span className="numeral">{packages.length ? 'IV' : 'III'}</span>
              {c.noteTitle} <span className="muted small">({t.common.optional})</span>
            </legend>
            <Field id="co-note" label={c.note} error={errors.note}>
              <textarea
                id="co-note"
                className={`inp${errors.note ? ' bad' : ''}`}
                rows={2}
                maxLength={500}
                placeholder={c.notePlaceholder}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value)
                  clearFieldError('note')
                }}
              />
            </Field>
          </fieldset>

          <div className="co-submit">
            {formErrors.length > 0 && (
              <div className="alert-err" role="alert">
                <p className="alert-err-title">{c.fixErrorsTitle}</p>
                {formErrors.length === 1 ? (
                  <p>{formErrors[0]}</p>
                ) : (
                  <ul>
                    {formErrors.map((text, index) => (
                      <li key={index}>{text}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <button type="submit" className="btn-cart" disabled={submitting || cart.hasAvailabilityIssues}>
              {submitting ? c.placing : c.placeOrder(money(total))}
            </button>
            <p className="muted small center">{c.noPayment}</p>
          </div>
        </form>

        <aside className="co-sum" aria-labelledby="summary">
          <h2 id="summary" className="ttl">
            {c.summary}
          </h2>
          {cart.items.map((line) => (
            <div key={line.id} className="sum-line">
              <span className="sum-img">
                {line.imageUrl ? <img src={line.imageUrl} alt="" /> : <RefillBottle ml={line.ml} title={line.productName} />}
              </span>
              <span className="sum-text">
                <span>
                  {line.productName}
                  {line.discountPercent ? <span className="sale-pill" style={{ marginLeft: 8 }}>-{line.discountPercent}%</span> : null}
                </span>
                {line.brand && <span className="acc small">{line.brand}</span>}
                <span className="muted small">
                  {line.ml} {t.common.ml} {bottleName(line.ml, t).toLowerCase()} × {line.quantity}
                </span>
                {!line.available && (
                  <span className="field-err">
                    {c.notEnough}{' '}
                    <button type="button" className="ulink small" onClick={openBag}>
                      {c.adjustBag}
                    </button>
                    .
                  </span>
                )}
              </span>
              <span className="price-stack small">
                {line.discountPercent && line.originalLineTotal && <span className="price-old tiny">{money(line.originalLineTotal)}</span>}
                <span className={line.discountPercent ? 'price-sale' : undefined}>{money(line.lineTotal)}</span>
              </span>
            </div>
          ))}
          <div className="sum-totals">
            <div className="row-between">
              <span className="muted">{c.fragrances}</span>
              <span>{money(Number(cart.discountTotal) > 0 && cart.originalTotal ? cart.originalTotal : cart.total)}</span>
            </div>
            {Number(cart.discountTotal) > 0 && (
              <div className="row-between">
                <span className="muted">{t.common.discount}</span>
                <span className="price-sale">- {money(cart.discountTotal!)}</span>
              </div>
            )}
            {gift && (
              <div className="row-between">
                <span className="muted">{tr(gift, 'name')}</span>
                <span>{money(gift.price)}</span>
              </div>
            )}
            <div className="row-between">
              <span className="muted">{delivery ? t.common.delivery : c.pickup}</span>
              <span>{delivery ? c.confirmedByPhone : t.common.free}</span>
            </div>
          </div>
          <div className="row-between sum-total">
            <span>{t.common.total}</span>
            <span className="big">{money(total)}</span>
          </div>
        </aside>
      </div>
    </section>
  )
}

function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="field">
      <label htmlFor={id}>
        <span>{label}</span>
        {required && (
          <span className="req-star" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error && (
        <span id={`${id}-err`} className="field-err" role="alert">
          {error}
        </span>
      )}
      {hint && !error && <span className="muted small">{hint}</span>}
    </div>
  )
}
