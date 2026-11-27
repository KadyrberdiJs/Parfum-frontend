import { useEffect, useState, type FormEvent } from 'react'
import { Icon, type IconName } from '../components/Icon'
import { LogoRow } from '../components/Logo'
import { Link, matchPath, useRouter } from '../lib/router'
import { useAuth } from '../state/auth'
import { CategoriesPage } from './pages/CategoriesPage'
import { CollectionsPage } from './pages/CollectionsPage'
import { DashboardPage } from './pages/DashboardPage'
import { GiftPackagesPage } from './pages/GiftPackagesPage'
import { LandingPage } from './pages/LandingPage'
import { OrdersPage } from './pages/OrdersPage'
import { ProductEditorPage } from './pages/ProductEditorPage'
import { ProductsPage } from './pages/ProductsPage'
import { AdminUiProvider, Button, cx, errorText, Field, Input, Loading } from './ui'

type NavEntry = { to: string; label: string; icon: IconName; superOnly?: boolean; match: (path: string) => boolean }

const NAV: Array<{ group: string; items: NavEntry[] }> = [
  {
    group: 'Shop',
    items: [
      { to: '/admin', label: 'Overview', icon: 'dashboard', match: (path) => path === '/admin' },
      { to: '/admin/orders', label: 'Orders', icon: 'receipt', match: (path) => path.startsWith('/admin/orders') },
      { to: '/admin/products', label: 'Products', icon: 'bottle', match: (path) => path.startsWith('/admin/products') },
    ],
  },
  {
    group: 'Catalogue',
    items: [
      { to: '/admin/categories', label: 'Categories', icon: 'folder', superOnly: true, match: (path) => path.startsWith('/admin/categories') },
      { to: '/admin/collections', label: 'Collections', icon: 'layers', superOnly: true, match: (path) => path.startsWith('/admin/collections') },
      { to: '/admin/gifts', label: 'Gift wrapping', icon: 'gift', superOnly: true, match: (path) => path.startsWith('/admin/gifts') },
    ],
  },
  {
    group: 'Website',
    items: [{ to: '/admin/landing', label: 'Landing page', icon: 'layout', superOnly: true, match: (path) => path.startsWith('/admin/landing') }],
  },
]

const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN']

export default function AdminApp() {
  const { user, ready } = useAuth()

  useEffect(() => {
    document.title = 'Gladius Admin'
    return () => {
      document.title = 'Gladius — Silent elegance, unforgettable presence'
    }
  }, [])

  return (
    <AdminUiProvider>
      <div className="min-h-screen bg-stone-50 font-sans text-[14px] leading-normal text-stone-900 antialiased">
        {!ready ? <Loading /> : !user ? <SignIn /> : !ADMIN_ROLES.includes(user.role) ? <NoAccess /> : <Shell isSuper={user.role === 'SUPER_ADMIN'} />}
      </div>
    </AdminUiProvider>
  )
}

function SignIn() {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!username.trim() || !password) return setError('Enter your username and password.')
    setBusy(true)
    setError('')
    try {
      await login(username.trim(), password)
    } catch (caught) {
      setError(errorText(caught).includes('nauthorized') ? 'Username or password is incorrect.' : errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} noValidate className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
        <LogoRow className="mx-auto mb-1 h-7 w-40 text-[#4a3428]" />
        <p className="mb-8 text-center text-[13px] text-stone-500">Admin</p>
        <div className="flex flex-col gap-4">
          <Field label="Username" htmlFor="admin-user">
            <Input id="admin-user" autoComplete="username" autoFocus value={username} onChange={(event) => setUsername(event.target.value)} />
          </Field>
          <Field label="Password" htmlFor="admin-pass">
            <Input id="admin-pass" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          {error && (
            <p className="text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" variant="primary" loading={busy} className="mt-2 w-full">
            Sign in
          </Button>
        </div>
      </form>
    </div>
  )
}

function NoAccess() {
  const { user, logout } = useAuth()
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-sm rounded-xl border border-stone-200 bg-white p-8 text-center shadow-sm">
        <p className="font-medium">No admin access</p>
        <p className="mt-2 text-sm text-stone-500">{user?.fullName} is signed in as a customer. Sign in with a shop admin account to manage the shop.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link to="/" className="inline-flex h-10 items-center rounded-md border border-stone-300 px-4 text-sm hover:bg-stone-50">
            Back to the shop
          </Link>
          <Button variant="primary" onClick={() => void logout()}>
            Switch account
          </Button>
        </div>
      </div>
    </div>
  )
}

function Shell({ isSuper }: { isSuper: boolean }) {
  const { pathname } = useRouter()
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => setMenuOpen(false), [pathname])

  const sidebar = (
    <nav aria-label="Admin" className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 border-b border-stone-200 px-5">
        <LogoRow className="h-5 w-28 text-[#4a3428]" />
        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-600">Admin</span>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {NAV.map((group) => {
          const items = group.items.filter((item) => isSuper || !item.superOnly)
          if (items.length === 0) return null
          return (
            <div key={group.group} className="mb-5">
              <p className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-stone-400">{group.group}</p>
              {items.map((item) => {
                const active = item.match(pathname)
                return (
                  <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined} className={cx('mb-0.5 flex h-9 items-center gap-3 rounded-md px-2 text-[14px]', active ? 'bg-stone-100 font-medium text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900')}>
                    <Icon name={item.icon} size={18} className={active ? 'text-brand-600' : ''} />
                    {item.label}
                  </Link>
                )
              })}
            </div>
          )
        })}
      </div>
      <div className="border-t border-stone-200 p-3">
        <a href="/" target="_blank" rel="noopener noreferrer" className="mb-1 flex h-9 items-center gap-3 rounded-md px-2 text-stone-600 hover:bg-stone-50 hover:text-stone-900">
          <Icon name="external" size={18} />
          View shop
        </a>
        <div className="flex items-center justify-between gap-2 px-2 pt-2">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium">{user?.fullName}</p>
            <p className="text-xs text-stone-500">{user?.role === 'SUPER_ADMIN' ? 'Super admin' : 'Shop admin'}</p>
          </div>
          <button onClick={() => void logout()} title="Sign out" aria-label="Sign out" className="inline-flex h-8 w-8 items-center justify-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-900">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </div>
    </nav>
  )

  return (
    <div className="lg:pl-60">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-stone-200 bg-white lg:block">{sidebar}</aside>
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-stone-900/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl">{sidebar}</aside>
        </div>
      )}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-stone-200 bg-white px-4 lg:hidden">
        <button aria-label="Open menu" onClick={() => setMenuOpen(true)} className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-stone-100">
          <Icon name="menu" />
        </button>
        <LogoRow className="h-5 w-28 text-[#4a3428]" />
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <AdminRoute pathname={pathname} isSuper={isSuper} />
      </main>
    </div>
  )
}

function AdminRoute({ pathname, isSuper }: { pathname: string; isSuper: boolean }) {
  const path = pathname.replace(/\/+$/, '') || '/admin'
  if (path === '/admin') return <DashboardPage />
  if (path === '/admin/orders') return <OrdersPage />
  if (path === '/admin/products') return <ProductsPage />
  if (path === '/admin/products/new') return <ProductEditorPage key="new" productId={null} />
  const product = matchPath('/admin/products/:id', path)
  if (product && /^\d+$/.test(product.id)) return <ProductEditorPage key={product.id} productId={Number(product.id)} />
  if (isSuper) {
    if (path === '/admin/categories') return <CategoriesPage />
    if (path === '/admin/collections') return <CollectionsPage />
    if (path === '/admin/gifts') return <GiftPackagesPage />
    if (path === '/admin/landing') return <LandingPage />
  }
  return (
    <div className="py-20 text-center">
      <p className="font-medium">Page not found</p>
      <Link to="/admin" className="mt-2 inline-block text-sm text-brand-700 underline">
        Back to overview
      </Link>
    </div>
  )
}
