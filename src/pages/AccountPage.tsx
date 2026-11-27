import { useEffect, useState, type FormEvent } from 'react'
import { RefillBottle } from '../components/RefillBottle'
import { api, ApiError } from '../lib/api'
import { formatDate, money, STATUS_LABEL } from '../lib/format'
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
      if (form.fullName.trim().length < 5) return setError('Full name must be at least 5 characters.')
      if (form.username.trim().length < 3) return setError('Username must be at least 3 characters.')
      if (form.password.length < 8) return setError('Password must be at least 8 characters.')
    } else if (!form.username.trim() || !form.password) {
      return setError('Enter your username and password.')
    }
    setBusy(true)
    try {
      if (tab === 'login') await login(form.username.trim(), form.password)
      else await register({ fullName: form.fullName.trim(), username: form.username.trim(), email: form.email.trim(), password: form.password })
      if (next) navigate(next)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) setError('Username or password is incorrect.')
      else if (caught instanceof ApiError && caught.status === 409) setError('That username or email is already taken.')
      else setError(caught instanceof Error ? caught.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="ctn account-auth">
      <h1 className="ttl page-title">My Account</h1>
      <p className="muted center">Sign in to follow your orders and check out faster.</p>
      <div className="tabs" role="tablist" aria-label="Account">
        <button role="tab" className={`tab${tab === 'login' ? ' on' : ''}`} aria-selected={tab === 'login'} onClick={() => setTab('login')}>
          Sign in
        </button>
        <button role="tab" className={`tab${tab === 'register' ? ' on' : ''}`} aria-selected={tab === 'register'} onClick={() => setTab('register')}>
          Create account
        </button>
      </div>
      <form onSubmit={submit} noValidate className="auth-form">
        {tab === 'register' && (
          <div className="field">
            <label htmlFor="re-name">Full name</label>
            <input id="re-name" className="inp" autoComplete="name" value={form.fullName} onChange={set('fullName')} />
          </div>
        )}
        <div className="field">
          <label htmlFor="au-user">Username</label>
          <input id="au-user" className="inp" autoComplete="username" value={form.username} onChange={set('username')} />
        </div>
        {tab === 'register' && (
          <div className="field">
            <label htmlFor="re-mail">Email (optional)</label>
            <input id="re-mail" className="inp" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
          </div>
        )}
        <div className="field">
          <label htmlFor="au-pass">Password</label>
          <input id="au-pass" className="inp" type="password" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} />
          {tab === 'register' && <span className="muted small">At least 8 characters.</span>}
        </div>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn-cart" disabled={busy}>
          {busy ? 'One moment…' : tab === 'login' ? 'Sign in' : 'Create account'}
        </button>
      </form>
    </section>
  )
}

function Orders() {
  const { user, logout } = useAuth()
  const [orders, setOrders] = useState<Order[] | null>(null)

  useEffect(() => {
    api<Order[]>('/orders/my?limit=50')
      .then(setOrders)
      .catch(() => setOrders([]))
  }, [])

  if (!user) return null
  return (
    <section className="ctn page-pad account">
      <h1 className="ttl page-title left">Welcome, {user.fullName.split(' ')[0]}</h1>
      <div className="acc-grid">
        <div className="orders">
          <h2 className="ttl sub-title">My orders</h2>
          {orders === null && <div className="order-card skeleton tall" />}
          {orders?.length === 0 && (
            <div className="order-card">
              <p className="ttl sub-title">No orders yet</p>
              <Link to="/shop" className="dlink">
                – Discover fragrances –
              </Link>
            </div>
          )}
          {orders?.map((order) => (
            <article key={order.id} className="order-card">
              <div className="row-between top">
                <span>
                  <span>Order #{order.id}</span>
                  <span className="muted small">
                    {formatDate(order.createdAt)} · {order.fulfillmentType === 'PICKUP' ? 'Boutique pickup' : 'Delivery'}
                  </span>
                </span>
                <span className={`status st-${order.status.toLowerCase()}`}>{STATUS_LABEL[order.status]}</span>
              </div>
              {order.items.map((item) => (
                <div key={item.id} className="sum-line">
                  <span className="sum-img">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <RefillBottle ml={item.ml} title={item.productName} />}</span>
                  <span className="sum-text">
                    <span>{item.productName}</span>
                    {item.brand && <span className="acc small">{item.brand}</span>}
                    <span className="muted small">
                      {item.ml} ml × {item.quantity}
                    </span>
                  </span>
                  <span className="small">{money(item.lineTotal)}</span>
                </div>
              ))}
              {order.giftPackageName && (
                <p className="muted small">
                  {order.giftPackageName}
                  {order.giftRecipient ? ` for ${order.giftRecipient}` : ''} · {money(order.giftFee)}
                </p>
              )}
              <div className="row-between foot-line">
                <span className="muted small">
                  {order.fulfillmentType === 'PICKUP' ? 'Pickup · free' : order.status === 'PENDING' ? 'Delivery fee: confirmed when we call' : `Delivery fee: ${money(order.deliveryFee)}`}
                </span>
                <span>Total {money(order.total)}</span>
              </div>
            </article>
          ))}
        </div>
        <aside className="profile">
          <h2 className="ttl sub-title">Profile</h2>
          <dl>
            <div>
              <dt>Name</dt>
              <dd>{user.fullName}</dd>
            </div>
            <div>
              <dt>Username</dt>
              <dd>{user.username}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user.email ?? '—'}</dd>
            </div>
          </dl>
          <button className="ulink" onClick={() => void logout()}>
            Sign out
          </button>
        </aside>
      </div>
    </section>
  )
}
