import { useEffect, useState, type FormEvent } from 'react'
import { RefillBottle } from '../components/RefillBottle'
import { api, ApiError } from '../lib/api'
import { useI18n } from '../i18n'
import { money } from '../lib/format'
import { isSafeInternalPath, Link, useRouter, useSearchParams } from '../lib/router'
import type { Order } from '../lib/types'
import { useAuth } from '../state/auth'

export function AccountPage() {
  const { user, ready } = useAuth()
  if (!ready) return <section className="ctn sec" aria-busy="true" />
  return user ? <Orders /> : <SignIn />
}

function SignIn() {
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
    <section className="ctn account-auth">
      <h1 className="ttl page-title">{a.title}</h1>
      <p className="muted center">{a.intro}</p>
      <div className="tabs" role="tablist" aria-label={a.tabs}>
        <button role="tab" className={`tab${tab === 'login' ? ' on' : ''}`} aria-selected={tab === 'login'} onClick={() => setTab('login')}>
          {a.signIn}
        </button>
        <button role="tab" className={`tab${tab === 'register' ? ' on' : ''}`} aria-selected={tab === 'register'} onClick={() => setTab('register')}>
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
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn-cart" disabled={busy}>
          {busy ? a.wait : tab === 'login' ? a.signIn : a.createAccount}
        </button>
      </form>
    </section>
  )
}

function Orders() {
  const { user, logout } = useAuth()
  const [orders, setOrders] = useState<Order[] | null>(null)
  const { t, tr } = useI18n()
  const a = t.account

  useEffect(() => {
    api<Order[]>('/orders/my?limit=50')
      .then(setOrders)
      .catch(() => setOrders([]))
  }, [])

  if (!user) return null
  return (
    <section className="ctn page-pad account">
      <h1 className="ttl page-title left">{a.welcome(user.fullName.split(' ')[0])}</h1>
      <div className="acc-grid">
        <div className="orders">
          <h2 className="ttl sub-title">{a.myOrders}</h2>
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
            <article key={order.id} className="order-card">
              <div className="row-between top">
                <span>
                  <span>{a.order(order.id)}</span>
                  <span className="muted small">
                    {t.formatDate(new Date(order.createdAt))} · {order.fulfillmentType === 'PICKUP' ? t.common.pickup : t.common.delivery}
                  </span>
                </span>
                <span className={`status st-${order.status.toLowerCase()}`}>{t.status[order.status]}</span>
              </div>
              {order.items.map((item) => (
                <div key={item.id} className="sum-line">
                  <span className="sum-img">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <RefillBottle ml={item.ml} title={item.productName} />}</span>
                  <span className="sum-text">
                    <span>{item.productName}</span>
                    {item.brand && <span className="acc small">{item.brand}</span>}
                    <span className="muted small">
                      {item.ml} {t.common.ml} × {item.quantity}
                    </span>
                  </span>
                  <span className="small">{money(item.lineTotal)}</span>
                </div>
              ))}
              {order.giftPackageName && (
                <p className="muted small">
                  {tr(order, 'giftPackageName')}
                  {order.giftRecipient ? a.giftFor(order.giftRecipient) : ''} · {money(order.giftFee)}
                </p>
              )}
              <div className="row-between foot-line">
                <span className="muted small">
                  {order.fulfillmentType === 'PICKUP' ? a.pickupFree : order.status === 'PENDING' ? a.feePending : a.fee(money(order.deliveryFee))}
                </span>
                <span>{a.total(money(order.total))}</span>
              </div>
            </article>
          ))}
        </div>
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
      </div>
    </section>
  )
}
