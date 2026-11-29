import { useEffect, useState, type FormEvent } from 'react'
import { Icon, type IconName } from '../components/Icon'
import { LogoRow } from '../components/Logo'
import { api } from '../lib/api'
import { LangSwitch, useI18n } from '../i18n'
import { Link, matchPath, useRouter } from '../lib/router'
import { useAuth } from '../state/auth'
import type { AdminOrder } from './types'
import { CategoriesPage } from './pages/CategoriesPage'
import { CollectionsPage } from './pages/CollectionsPage'
import { DashboardPage } from './pages/DashboardPage'
import { GiftPackagesPage } from './pages/GiftPackagesPage'
import { LandingPage } from './pages/LandingPage'
import { OrdersPage } from './pages/OrdersPage'
import { ProductEditorPage } from './pages/ProductEditorPage'
import { ProductsPage } from './pages/ProductsPage'
import { CashPage, CashRegisterPage } from './pages/CashPage'
import { DebtsPage } from './pages/DebtsPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { InvoiceEditorPage } from './pages/InvoiceEditorPage'
import { InvoicesPage } from './pages/InvoicesPage'
import { ReturnsPage } from './pages/ReturnsPage'
import { StockCostPage } from './pages/StockCostPage'
import { SupplierPage } from './pages/SupplierPage'
import { SuppliersPage } from './pages/SuppliersPage'
import { AdminUiProvider, Button, cx, errorText, Field, Input, Loading } from './ui'
import { useT, type AdminKey } from './i18n'

type NavEntry = { to: string; label: AdminKey; icon: IconName; superOnly?: boolean; match: (path: string) => boolean }

const NAV: Array<{ group: AdminKey; items: NavEntry[] }> = [
  {
    group: 'Shop',
    items: [
      { to: '/admin', label: 'Overview', icon: 'dashboard', match: (path) => path === '/admin' },
      { to: '/admin/orders', label: 'Orders', icon: 'receipt', match: (path) => path.startsWith('/admin/orders') },
      { to: '/admin/products', label: 'Products', icon: 'bottle', match: (path) => path.startsWith('/admin/products') },
    ],
  },
  {
    group: 'Money',
    items: [
      { to: '/admin/invoices', label: 'Purchases', icon: 'truck', match: (path) => path.startsWith('/admin/invoices') },
      { to: '/admin/suppliers', label: 'Suppliers', icon: 'user', match: (path) => path.startsWith('/admin/suppliers') },
      { to: '/admin/cash', label: 'Cash', icon: 'cash', match: (path) => path.startsWith('/admin/cash') },
      { to: '/admin/expenses', label: 'Expenses', icon: 'wallet', match: (path) => path.startsWith('/admin/expenses') },
      { to: '/admin/debts', label: 'Debts', icon: 'scale', match: (path) => path.startsWith('/admin/debts') },
      { to: '/admin/returns', label: 'Returns', icon: 'undo', match: (path) => path.startsWith('/admin/returns') },
      { to: '/admin/stock-cost', label: 'Stock value', icon: 'chart', match: (path) => path.startsWith('/admin/stock-cost') },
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
  const { t } = useI18n()

  useEffect(() => {
    document.title = 'Gladius Admin'
    return () => {
      document.title = t.meta.title
    }
  }, [t])

  return (
    <AdminUiProvider>
      <div className="min-h-[100dvh] overflow-x-clip bg-stone-50 font-sans text-[14px] leading-normal text-stone-900 antialiased">
        {!ready ? <Loading /> : !user ? <SignIn /> : !ADMIN_ROLES.includes(user.role) ? <NoAccess /> : <Shell isSuper={user.role === 'SUPER_ADMIN'} />}
      </div>
    </AdminUiProvider>
  )
}

function SignIn() {
  const a = useT()
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!username.trim() || !password) return setError(a('Enter your username and password.'))
    setBusy(true)
    setError('')
    try {
      await login(username.trim(), password)
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center px-4 py-8">
      <form onSubmit={submit} noValidate className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:rounded-xl sm:p-8">
        <LogoRow className="mx-auto mb-1 h-7 w-40 text-[#4a3428]" />
        <p className="mb-7 text-center text-[13px] text-stone-500 sm:mb-8">{a('Admin')}</p>
        <div className="flex flex-col gap-4">
          <Field label={a('Username')} htmlFor="admin-user">
            <Input id="admin-user" autoComplete="username" autoFocus value={username} onChange={(event) => setUsername(event.target.value)} />
          </Field>
          <Field label={a('Password')} htmlFor="admin-pass">
            <Input id="admin-pass" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          {error && (
            <p className="text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" variant="primary" loading={busy} className="mt-2 w-full">
            {a('Sign in')}
          </Button>
          <LangSwitch className="justify-center" />
        </div>
      </form>
    </div>
  )
}

function NoAccess() {
  const a = useT()
  const { user, logout } = useAuth()
  return (
    <div className="flex min-h-[100dvh] items-center justify-center px-4 py-8">
      <div className="max-w-sm rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-sm sm:rounded-xl sm:p-8">
        <p className="font-medium">{a('No admin access')}</p>
        <p className="mt-2 text-sm text-stone-500">{a('{name} is signed in as a customer. Sign in with a shop admin account to manage the shop.', { name: user?.fullName ?? '' })}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          <Link to="/" className="inline-flex h-11 items-center justify-center rounded-md border border-stone-300 px-4 text-sm hover:bg-stone-50 sm:h-10">
            {a('Back to the shop')}
          </Link>
          <Button variant="primary" onClick={() => void logout()}>
            {a('Switch account')}
          </Button>
        </div>
      </div>
    </div>
  )
}

const MOBILE_TABS: Array<{ to: string; label: AdminKey; icon: IconName; match: (path: string) => boolean }> = [
  { to: '/admin', label: 'Overview', icon: 'dashboard', match: (path) => path === '/admin' },
  { to: '/admin/orders', label: 'Orders', icon: 'receipt', match: (path) => path.startsWith('/admin/orders') },
  { to: '/admin/products', label: 'Products', icon: 'bottle', match: (path) => path.startsWith('/admin/products') },
]

function mobileSectionTitle(pathname: string): AdminKey {
  const path = pathname.replace(/\/+$/, '') || '/admin'
  if (path === '/admin') return 'Overview'
  if (path.startsWith('/admin/orders')) return 'Orders'
  if (path === '/admin/products/new') return 'New product'
  if (matchPath('/admin/products/:id', path)) return 'Edit product'
  if (path.startsWith('/admin/products')) return 'Products'
  if (path === '/admin/invoices/new') return 'New invoice'
  if (path.startsWith('/admin/invoices')) return 'Purchases'
  if (path.startsWith('/admin/suppliers')) return 'Suppliers'
  if (path.startsWith('/admin/cash')) return 'Cash'
  if (path.startsWith('/admin/expenses')) return 'Expenses'
  if (path.startsWith('/admin/debts')) return 'Debts'
  if (path.startsWith('/admin/returns')) return 'Returns'
  if (path.startsWith('/admin/stock-cost')) return 'Stock value'
  if (path.startsWith('/admin/categories')) return 'Categories'
  if (path.startsWith('/admin/collections')) return 'Collections'
  if (path.startsWith('/admin/gifts')) return 'Gift wrapping'
  if (path.startsWith('/admin/landing')) return 'Landing page'
  return 'Admin'
}

// Detail pages show a back arrow to their list in the mobile top bar.
function detailBackTarget(path: string) {
  if (path === '/admin/products/new' || matchPath('/admin/products/:id', path)) return '/admin/products'
  if (path === '/admin/invoices/new' || matchPath('/admin/invoices/:id', path)) return '/admin/invoices'
  if (matchPath('/admin/suppliers/:id', path)) return '/admin/suppliers'
  if (matchPath('/admin/cash/:id', path)) return '/admin/cash'
  return null
}

function Shell({ isSuper }: { isSuper: boolean }) {
  const a = useT()
  const { pathname } = useRouter()
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [pendingOrders, setPendingOrders] = useState(0)

  useEffect(() => setMenuOpen(false), [pathname])

  // Poll pending orders for the live badge on the Orders tab (pauses when tab is hidden).
  useEffect(() => {
    let active = true
    const loadCount = () => {
      if (document.visibilityState === 'hidden') return
      api<AdminOrder[]>('/orders/manage?status=PENDING&limit=100')
        .then((list) => active && setPendingOrders(list.length))
        .catch(() => undefined)
    }
    loadCount()
    const timer = window.setInterval(loadCount, 60_000)
    const onVisible = () => document.visibilityState === 'visible' && loadCount()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  const normalized = pathname.replace(/\/+$/, '') || '/admin'
  const backTarget = detailBackTarget(normalized)
  const moreGroups = NAV.slice(1)
    .map((group) => ({ ...group, items: group.items.filter((item) => isSuper || !item.superOnly) }))
    .filter((group) => group.items.length > 0)
  const moreActive = moreGroups.some((group) => group.items.some((item) => item.match(normalized)))
  const initials = (user?.fullName ?? 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  const sidebar = (
    <nav aria-label={a('Admin')} className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 border-b border-stone-200 px-5">
        <LogoRow className="h-5 w-28 text-[#4a3428]" />
        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-600">{a('Admin')}</span>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {NAV.map((group) => {
          const items = group.items.filter((item) => isSuper || !item.superOnly)
          if (items.length === 0) return null
          return (
            <div key={a(group.group)} className="mb-5">
              <p className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-stone-400">{a(group.group)}</p>
              {items.map((item) => {
                const active = item.match(normalized)
                const badge = item.to === '/admin/orders' && pendingOrders > 0 ? (pendingOrders >= 100 ? '99+' : String(pendingOrders)) : null
                return (
                  <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined} className={cx('mb-0.5 flex h-9 items-center gap-3 rounded-md px-2 text-[14px]', active ? 'bg-stone-100 font-medium text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900')}>
                    <Icon name={item.icon} size={18} className={active ? 'text-brand-600' : ''} />
                    <span className="flex-1 truncate">{a(item.label)}</span>
                    {badge && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white">{badge}</span>}
                  </Link>
                )
              })}
            </div>
          )
        })}
      </div>
      <div className="border-t border-stone-200 p-3">
        <LangSwitch className="mb-1 px-1" />
        <a href="/" target="_blank" rel="noopener noreferrer" className="mb-1 flex h-9 items-center gap-3 rounded-md px-2 text-stone-600 hover:bg-stone-50 hover:text-stone-900">
          <Icon name="external" size={18} />
          {a('View shop')}
        </a>
        <div className="flex items-center justify-between gap-2 px-2 pt-2">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium">{user?.fullName}</p>
            <p className="text-xs text-stone-500">{user?.role === 'SUPER_ADMIN' ? a('Super admin') : a('Shop admin')}</p>
          </div>
          <button onClick={() => void logout()} title={a('Sign out')} aria-label={a('Sign out')} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-900">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </div>
    </nav>
  )

  return (
    <div className="lg:pl-60">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-stone-200 bg-white lg:block">{sidebar}</aside>

      {/* Mobile app top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-stone-200/80 bg-white/95 px-3 backdrop-blur-md lg:hidden">
        {backTarget ? (
          <Link to={backTarget} className="inline-flex h-10 min-w-0 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-stone-700 active:bg-stone-100">
            <Icon name="left" size={18} />
            <span className="truncate">{a(mobileSectionTitle(normalized))}</span>
          </Link>
        ) : (
          <div className="flex min-w-0 items-center gap-2.5 pl-1">
            <Link to="/admin" aria-label={a('Gladius Admin')}>
              <LogoRow className="h-5 w-24 text-[#4a3428]" />
            </Link>
            <span className="h-4 w-px bg-stone-200" aria-hidden="true" />
            <span className="truncate text-sm font-medium text-stone-700">{a(mobileSectionTitle(normalized))}</span>
          </div>
        )}
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={a('View shop')}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-stone-600 active:bg-stone-100"
        >
          <Icon name="external" size={16} />
          <span>{a('Shop')}</span>
        </a>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:py-8">
        <AdminRoute pathname={pathname} isSuper={isSuper} />
      </main>

      {/* Mobile app bottom tab bar */}
      <nav
        aria-label={a('Primary navigation')}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="grid h-16 grid-cols-4">
          {MOBILE_TABS.map((tab) => {
            const active = tab.match(normalized) && !menuOpen
            const badge = tab.to === '/admin/orders' && pendingOrders > 0 ? (pendingOrders >= 100 ? '99+' : String(pendingOrders)) : null
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? 'page' : undefined}
                className={cx('flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors active:bg-stone-50', active ? 'text-brand-700' : 'text-stone-500')}
              >
                <span className={cx('relative flex h-7 w-12 items-center justify-center rounded-full transition-colors', active && 'bg-brand-50')}>
                  <Icon name={tab.icon} size={20} />
                  {badge && (
                    <span className="absolute -right-0.5 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold leading-none text-white">
                      {badge}
                    </span>
                  )}
                </span>
                <span>{a(tab.label)}</span>
              </Link>
            )
          })}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            className={cx('flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors active:bg-stone-50', menuOpen || moreActive ? 'text-brand-700' : 'text-stone-500')}
          >
            <span className={cx('flex h-7 w-12 items-center justify-center rounded-full transition-colors', (menuOpen || moreActive) && 'bg-brand-50')}>
              <Icon name="menu" size={20} />
            </span>
            <span>{a('More')}</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" bottom sheet */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden">
          <button type="button" aria-label={a('Close menu')} className="absolute inset-0 bg-stone-900/40 backdrop-blur-[1px]" onClick={() => setMenuOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={a('Menu')}
            className="animate-sheet-up relative flex max-h-[85dvh] w-full flex-col rounded-t-2xl bg-white pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="flex justify-center pb-1 pt-2.5">
              <span className="h-1 w-10 rounded-full bg-stone-300" aria-hidden="true" />
            </div>
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">{initials}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-stone-900">{user?.fullName}</p>
                  <p className="text-xs text-stone-500">{user?.role === 'SUPER_ADMIN' ? a('Super admin') : a('Shop admin')}</p>
                </div>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label={a('Close menu')} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-stone-500 active:bg-stone-100">
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="overflow-y-auto overscroll-contain px-4 py-3">
              {moreGroups.map((group) => (
                <div key={a(group.group)} className="mb-4">
                  <p className="mb-1.5 px-2 text-[11px] font-medium uppercase tracking-wider text-stone-400">{a(group.group)}</p>
                  <div className="overflow-hidden rounded-xl border border-stone-200/80 divide-y divide-stone-100 bg-white">
                    {group.items.map((item) => {
                      const active = item.match(normalized)
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          aria-current={active ? 'page' : undefined}
                          className={cx('flex min-h-[48px] items-center justify-between gap-3 px-4 py-3 text-[15px] active:bg-stone-50', active ? 'bg-brand-50/50 font-medium text-brand-800' : 'text-stone-800')}
                        >
                          <span className="flex items-center gap-3">
                            <Icon name={item.icon} size={19} className={active ? 'text-brand-600' : 'text-stone-500'} />
                            {a(item.label)}
                          </span>
                          <Icon name="right" size={16} className="text-stone-400" />
                        </Link>
                      )
                    })}
                  </div>
                </div>
              ))}
              <div className="mb-3 flex items-center justify-between rounded-xl border border-stone-200/80 bg-white px-4 py-1.5">
                <span className="text-[15px] text-stone-800">{a('Language')}</span>
                <LangSwitch />
              </div>
              <div className="overflow-hidden rounded-xl border border-stone-200/80 divide-y divide-stone-100 bg-white">
                <a href="/" target="_blank" rel="noopener noreferrer" className="flex min-h-[48px] items-center justify-between gap-3 px-4 py-3 text-[15px] text-stone-800 active:bg-stone-50">
                  <span className="flex items-center gap-3">
                    <Icon name="external" size={19} className="text-stone-500" />
                    {a('View storefront')}
                  </span>
                  <Icon name="right" size={16} className="text-stone-400" />
                </a>
                <button type="button" onClick={() => void logout()} className="flex min-h-[48px] w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-medium text-red-700 active:bg-red-50">
                  <Icon name="logout" size={19} />
                  {a('Sign out')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function AdminRoute({ pathname, isSuper }: { pathname: string; isSuper: boolean }) {
  const a = useT()
  const path = pathname.replace(/\/+$/, '') || '/admin'
  if (path === '/admin') return <DashboardPage />
  if (path === '/admin/orders') return <OrdersPage />
  if (path === '/admin/products') return <ProductsPage />
  if (path === '/admin/products/new') return <ProductEditorPage key="new" productId={null} />
  const product = matchPath('/admin/products/:id', path)
  if (product && /^\d+$/.test(product.id)) return <ProductEditorPage key={product.id} productId={Number(product.id)} />
  if (path === '/admin/invoices') return <InvoicesPage />
  if (path === '/admin/invoices/new') return <InvoiceEditorPage key="new" invoiceId={null} />
  const invoice = matchPath('/admin/invoices/:id', path)
  if (invoice && /^\d+$/.test(invoice.id)) return <InvoiceEditorPage key={invoice.id} invoiceId={Number(invoice.id)} />
  if (path === '/admin/suppliers') return <SuppliersPage />
  const supplier = matchPath('/admin/suppliers/:id', path)
  if (supplier && /^\d+$/.test(supplier.id)) return <SupplierPage key={supplier.id} supplierId={Number(supplier.id)} />
  if (path === '/admin/cash') return <CashPage />
  const register = matchPath('/admin/cash/:id', path)
  if (register && /^\d+$/.test(register.id)) return <CashRegisterPage key={register.id} registerId={Number(register.id)} />
  if (path === '/admin/expenses') return <ExpensesPage />
  if (path === '/admin/debts') return <DebtsPage />
  if (path === '/admin/returns') return <ReturnsPage />
  if (path === '/admin/stock-cost') return <StockCostPage />
  if (isSuper) {
    if (path === '/admin/categories') return <CategoriesPage />
    if (path === '/admin/collections') return <CollectionsPage />
    if (path === '/admin/gifts') return <GiftPackagesPage />
    if (path === '/admin/landing') return <LandingPage />
  }
  return (
    <div className="py-20 text-center">
      <p className="font-medium">{a('Page not found')}</p>
      <Link to="/admin" className="mt-2 inline-block text-sm text-brand-700 underline">
        {a('Back to overview')}
      </Link>
    </div>
  )
}
