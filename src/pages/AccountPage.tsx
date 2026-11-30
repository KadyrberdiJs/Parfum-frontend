import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { RefillBottle } from '../components/RefillBottle'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'
import { money } from '../lib/format'
import { cardSrc } from '../lib/images'
import { isSafeInternalPath, Link, useRouter, useSearchParams } from '../lib/router'
import type { GiftPackage, Order } from '../lib/types'
import { useAuth } from '../state/auth'
import { useSite } from '../state/site'

const MIN_DELIVERY_FEE = 20

export function AccountPage() {
  const { user, ready, logout } = useAuth()
  const { home } = useSite()
  const { t } = useI18n()
  const a = t.account
  const [params] = useSearchParams()
  const [orders, setOrders] = useState<Order[] | null>(null)
  const packages: GiftPackage[] = home?.giftPackages ?? []

  const loadOrders = useCallback(async () => {
    try {
      setOrders(await api<Order[]>('/orders/my?limit=50'))
    } catch {
      setOrders([])
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    void loadOrders()
  }, [ready, user?.id, loadOrders])

  if (!ready) return <section className="ctn sec" aria-busy="true" />

  // Explicit auth navigation (e.g. from checkout's optional sign-in link) focuses the sign-in panel.
  const wantsAuth = !user && (Boolean(params.get('next')) || params.get('tab') === 'register')
  if (wantsAuth && orders !== null && orders.length === 0) {
    return (
      <section className="ctn account-auth">
        <SignInPanel heading={a.signIn} />
      </section>
    )
  }

  return (
    <section className="ctn page-pad account">
      <h1 className="ttl page-title left">{user ? a.welcome(user.fullName.split(' ')[0]) : a.title}</h1>
      {!user && <p className="muted mt-s">{a.guestOrdersNote}</p>}
      <div className="acc-grid">
        <div className="orders">
          {user && <h2 className="ttl sub-title">{a.myOrders}</h2>}
          {orders === null && <div className="order-card skeleton tall" />}
          {orders?.length === 0 && (
            <div className="order-card">
              <p className="ttl sub-title">{a.noOrders}</p>
              <Link to="/shop" className="dlink">
                – {t.common.discoverFragrances} –
              </Link>
            </div>
          )}
          {orders?.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              packages={packages}
              onUpdated={(updated) => setOrders((list) => (list ?? []).map((item) => (item.id === updated.id ? updated : item)))}
              onReload={loadOrders}
            />
          ))}
        </div>

        {user ? (
          <aside className="profile">
            <h2 className="ttl sub-title">{a.profile}</h2>
            <dl>
              <div>
                <dt>{a.name}</dt>
                <dd>{user.fullName}</dd>
              </div>
              <div>
                <dt>{a.username}</dt>
                <dd>{user.username}</dd>
              </div>
              <div>
                <dt>{a.email}</dt>
                <dd>{user.email ?? '—'}</dd>
              </div>
            </dl>
            <button className="ulink" onClick={() => void logout()}>
              {a.signOut}
            </button>
          </aside>
        ) : (
          <aside className="profile profile-auth">
            <SignInPanel heading={a.guestSignInHeading} compact />
          </aside>
        )}
      </div>
    </section>
  )
}

function OrderCard({
  order,
  packages,
  onUpdated,
  onReload,
}: {
  order: Order
  packages: GiftPackage[]
  onUpdated: (order: Order) => void
  onReload: () => Promise<void>
}) {
  const { t, tr } = useI18n()
  const a = t.account
  const c = t.checkout
  const isPending = order.status === 'PENDING'

  const [editing, setEditing] = useState(false)
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const [delivery, setDelivery] = useState(order.fulfillmentType === 'DELIVERY')
  const [address, setAddress] = useState(order.address ?? '')
  const [giftId, setGiftId] = useState<number | null>(order.giftPackageId)
  const [recipient, setRecipient] = useState(order.giftRecipient ?? '')
  const [message, setMessage] = useState(order.giftMessage ?? '')
  const [busy, setBusy] = useState<'save' | 'cancel' | null>(null)
  const [errorMessages, setErrorMessages] = useState<string[]>([])
  const [notice, setNotice] = useState<string | null>(null)

  const openEditor = () => {
    setDelivery(order.fulfillmentType === 'DELIVERY')
    setAddress(order.address ?? '')
    setGiftId(order.giftPackageId)
    setRecipient(order.giftRecipient ?? '')
    setMessage(order.giftMessage ?? '')
    setErrorMessages([])
    setNotice(null)
    setConfirmingCancel(false)
    setEditing(true)
  }

  const chosenGift = packages.find((item) => item.id === giftId) ?? null
  const previewGiftFee =
    giftId === null
      ? 0
      : chosenGift
        ? Number(chosenGift.price)
        : giftId === order.giftPackageId
          ? Number(order.giftFee)
          : 0
  const previewDeliveryFee = delivery
    ? order.fulfillmentType === 'DELIVERY'
      ? Number(order.deliveryFee)
      : MIN_DELIVERY_FEE
    : 0
  const previewTotal = Number(order.itemsTotal) + previewGiftFee + previewDeliveryFee

  const saveEdit = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMessages([])
    setNotice(null)
    if (delivery && !address.trim()) {
      setErrorMessages([c.addressError])
      return
    }
    setBusy('save')
    try {
      const payload: Record<string, unknown> = {
        fulfillmentType: delivery ? 'DELIVERY' : 'PICKUP',
        address: delivery ? address.trim() : null,
      }
      if (giftId !== order.giftPackageId) payload.giftPackageId = giftId
      if (giftId !== null) {
        payload.giftRecipient = recipient.trim() || null
        payload.giftMessage = message.trim() || null
      }
      const updated = await api<Order>(`/orders/${order.id}`, {
        method: 'PATCH',
        body: payload,
      })
      onUpdated(updated)
      setEditing(false)
      setNotice(a.updated)
    } catch (caught) {
      setErrorMessages(caught instanceof ApiError ? caught.messages : [t.errors.generic])
      await onReload()
    } finally {
      setBusy(null)
    }
  }

  const cancelOrder = async () => {
    setErrorMessages([])
    setNotice(null)
    setBusy('cancel')
    try {
      const updated = await api<Order>(`/orders/${order.id}/cancel`, { method: 'POST' })
      onUpdated(updated)
      setConfirmingCancel(false)
      setEditing(false)
      setNotice(a.cancelled)
    } catch (caught) {
      setErrorMessages(caught instanceof ApiError ? caught.messages : [t.errors.generic])
      await onReload()
    } finally {
      setBusy(null)
    }
  }

  return (
    <article className="order-card">
      <div className="row-between top">
        <span>
          <span className="ttl" style={{ fontSize: 22 }}>
            {a.order(order.id)}
          </span>
          <span className="muted small">
            {t.formatDate(new Date(order.createdAt))} · {order.fulfillmentType === 'PICKUP' ? t.common.pickup : t.common.delivery}
          </span>
        </span>
        <span className={`status st-${order.status.toLowerCase()}`}>{t.status[order.status]}</span>
      </div>

      {notice && (
        <div className="alert-ok" role="status">
          {notice}
        </div>
      )}

      {errorMessages.length > 0 && !editing && (
        <div className="alert-err" role="alert">
          {errorMessages.map((text, index) => (
            <p key={index}>{text}</p>
          ))}
        </div>
      )}

      {order.items.map((item) => {
        const originalLineTotal = item.originalUnitPrice ? Number(item.originalUnitPrice) * item.quantity : null
        return (
          <div key={item.id} className="sum-line">
            <span className="sum-img">
              {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <RefillBottle ml={item.ml} title={item.productName} />}
            </span>
            <span className="sum-text">
              <span>
                {item.productName}
                {item.discountPercent ? <span className="sale-pill" style={{ marginLeft: 8 }}>-{item.discountPercent}%</span> : null}
              </span>
              {item.brand && <span className="acc small">{item.brand}</span>}
              <span className="muted small">
                {item.ml} {t.common.ml} × {item.quantity}
              </span>
            </span>
            <span className="price-stack small">
              {originalLineTotal !== null && <span className="price-old tiny">{money(originalLineTotal)}</span>}
              <span className={originalLineTotal !== null ? 'price-sale' : undefined}>{money(item.lineTotal)}</span>
            </span>
          </div>
        )
      })}

      <div className="order-meta">
        {Number(order.discountTotal) > 0 && <p className="price-sale small">{a.discount(money(order.discountTotal!))}</p>}
        {order.fulfillmentType === 'DELIVERY' && order.address && (
          <p className="muted small">
            {a.addressLabel}: {order.address}
          </p>
        )}
        {order.giftPackageName && (
          <p className="muted small">
            {tr(order, 'giftPackageName')}
            {order.giftRecipient ? a.giftFor(order.giftRecipient) : ''} · {money(order.giftFee)}
          </p>
        )}
      </div>

      <div className="row-between foot-line">
        <span className="muted small">
          {order.fulfillmentType === 'PICKUP' ? a.pickupFree : order.status === 'PENDING' ? a.feePending : a.fee(money(order.deliveryFee))}
        </span>
        <span className="big">{a.total(money(order.total))}</span>
      </div>

      {isPending && !editing && !confirmingCancel && (
        <div className="order-actions">
          <p className="muted small">{a.editableHint}</p>
          <div className="order-actions-row">
            <button type="button" className="btn-out btn-sm" onClick={openEditor}>
              {a.editOrder}
            </button>
            <button
              type="button"
              className="btn-danger-out"
              onClick={() => {
                setErrorMessages([])
                setNotice(null)
                setConfirmingCancel(true)
              }}
            >
              {a.cancelOrder}
            </button>
          </div>
        </div>
      )}

      {isPending && confirmingCancel && (
        <div className="order-confirm" role="alertdialog" aria-label={a.cancelOrder}>
          <p>{a.cancelConfirm}</p>
          <div className="order-actions-row">
            <button type="button" className="btn-danger-solid" disabled={busy === 'cancel'} onClick={() => void cancelOrder()}>
              {busy === 'cancel' ? a.cancelling : a.confirmCancel}
            </button>
            <button type="button" className="btn-out btn-sm" disabled={busy === 'cancel'} onClick={() => setConfirmingCancel(false)}>
              {a.keepOrder}
            </button>
          </div>
        </div>
      )}

      {isPending && editing && (
        <form onSubmit={saveEdit} noValidate className="order-editor">
          {errorMessages.length > 0 && (
            <div className="alert-err" role="alert">
              {errorMessages.map((text, index) => (
                <p key={index}>{text}</p>
              ))}
            </div>
          )}

          <div className="field">
            <label>{c.receive}</label>
            <div className="radios">
              <label className={`radio-card${delivery ? ' on' : ''}`}>
                <input type="radio" name={`fulfilment-${order.id}`} checked={delivery} onChange={() => setDelivery(true)} />
                <span>
                  <span>{t.common.delivery}</span>
                  <span className="muted small">{c.deliveryHint}</span>
                </span>
              </label>
              <label className={`radio-card${!delivery ? ' on' : ''}`}>
                <input type="radio" name={`fulfilment-${order.id}`} checked={!delivery} onChange={() => setDelivery(false)} />
                <span>
                  <span>{t.common.pickup}</span>
                  <span className="muted small">{c.pickupHint}</span>
                </span>
              </label>
            </div>
          </div>

          {delivery && (
            <div className="field">
              <label htmlFor={`addr-${order.id}`}>
                <span>{c.address}</span>
                <span className="req-star" aria-hidden="true">
                  *
                </span>
              </label>
              <textarea
                id={`addr-${order.id}`}
                className={`inp${errorMessages.length > 0 && !address.trim() ? ' bad' : ''}`}
                rows={2}
                maxLength={300}
                placeholder={c.addressPlaceholder}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </div>
          )}

          {packages.length > 0 && (
            <div className="field">
              <label>{c.giftWrapping}</label>
              <div className="gift-list" role="radiogroup">
                <label className={`gift-opt${giftId === null ? ' on' : ''}`}>
                  <input type="radio" name={`gift-${order.id}`} checked={giftId === null} onChange={() => setGiftId(null)} />
                  <span className="gift-text">
                    <span className="row-between">
                      <span>{c.noGift}</span>
                      <span className="acc small">{c.included}</span>
                    </span>
                  </span>
                </label>
                {packages.map((item) => (
                  <label key={item.id} className={`gift-opt${giftId === item.id ? ' on' : ''}`}>
                    <input type="radio" name={`gift-${order.id}`} checked={giftId === item.id} onChange={() => setGiftId(item.id)} />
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
            </div>
          )}

          {giftId !== null && (
            <>
              <div className="field">
                <label htmlFor={`rec-${order.id}`}>{c.recipient}</label>
                <input
                  id={`rec-${order.id}`}
                  className="inp"
                  maxLength={60}
                  placeholder={c.recipientPlaceholder}
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor={`msg-${order.id}`}>{c.message}</label>
                <textarea
                  id={`msg-${order.id}`}
                  className="inp"
                  rows={2}
                  maxLength={300}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </div>
            </>
          )}

          <div className="row-between">
            <span className="muted small">{t.common.total}</span>
            <span className="big">{money(previewTotal)}</span>
          </div>

          <div className="order-actions-row">
            <button type="submit" className="btn-primary-sm" disabled={busy === 'save'}>
              {busy === 'save' ? a.saving : a.saveChanges}
            </button>
            <button type="button" className="btn-out btn-sm" disabled={busy === 'save'} onClick={() => setEditing(false)}>
              {a.discard}
            </button>
          </div>
        </form>
      )}
    </article>
  )
}

function SignInPanel({ heading, compact = false }: { heading: string; compact?: boolean }) {
  const { login, register } = useAuth()
  const { navigate } = useRouter()
  const { t } = useI18n()
  const a = t.account
  const [params] = useSearchParams()
  const rawNext = params.get('next')
  const next = isSafeInternalPath(rawNext) ? rawNext : null
  const [tab, setTab] = useState<'login' | 'register'>(() => (params.get('tab') === 'register' ? 'register' : 'login'))
  const [form, setForm] = useState({ fullName: '', username: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (tab === 'register') {
      if (form.fullName.trim().length < 5) return setError(a.nameShort)
      if (form.username.trim().length < 3) return setError(a.usernameShort)
      if (form.password.length < 8) return setError(a.passwordShort)
    } else if (!form.username.trim() || !form.password) {
      return setError(a.missing)
    }
    setBusy(true)
    try {
      if (tab === 'login') await login(form.username.trim(), form.password)
      else await register({ fullName: form.fullName.trim(), username: form.username.trim(), email: form.email.trim(), password: form.password })
      if (next) navigate(next)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) setError(a.incorrect)
      else if (caught instanceof ApiError && caught.status === 409) setError(a.taken)
      else setError(caught instanceof ApiError ? caught.message : t.errors.generic)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {compact ? <h2 className="ttl sub-title">{heading}</h2> : <h1 className="ttl page-title">{heading}</h1>}
      <p className={compact ? 'muted small' : 'muted center'}>{a.intro}</p>
      <div className="tabs" role="tablist" aria-label={a.tabs}>
        <button type="button" role="tab" className={`tab${tab === 'login' ? ' on' : ''}`} aria-selected={tab === 'login'} onClick={() => setTab('login')}>
          {a.signIn}
        </button>
        <button type="button" role="tab" className={`tab${tab === 'register' ? ' on' : ''}`} aria-selected={tab === 'register'} onClick={() => setTab('register')}>
          {a.createAccount}
        </button>
      </div>
      <form onSubmit={submit} noValidate className="auth-form">
        {tab === 'register' && (
          <div className="field">
            <label htmlFor="re-name">{a.fullName}</label>
            <input id="re-name" className="inp" autoComplete="name" value={form.fullName} onChange={set('fullName')} />
          </div>
        )}
        <div className="field">
          <label htmlFor="au-user">{a.username}</label>
          <input id="au-user" className="inp" autoComplete="username" value={form.username} onChange={set('username')} />
        </div>
        {tab === 'register' && (
          <div className="field">
            <label htmlFor="re-mail">{a.emailOptional}</label>
            <input id="re-mail" className="inp" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
          </div>
        )}
        <div className="field">
          <label htmlFor="au-pass">{a.password}</label>
          <input id="au-pass" className="inp" type="password" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} />
          {tab === 'register' && <span className="muted small">{a.passwordHint}</span>}
        </div>
        {error && (
          <div className="alert-err" role="alert">
            <p>{error}</p>
          </div>
        )}
        <button type="submit" className="btn-cart" disabled={busy}>
          {busy ? a.wait : tab === 'login' ? a.signIn : a.createAccount}
        </button>
      </form>
    </>
  )
}
