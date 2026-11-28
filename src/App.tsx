import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { CartDrawer } from './components/CartDrawer'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Footer } from './components/Footer'
import { Header, MobileMenu } from './components/Header'
import { SearchOverlay } from './components/SearchOverlay'
import { I18nProvider, useI18n } from './i18n'
import { matchPath, RouterProvider, useRouter } from './lib/router'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProductPage } from './pages/ProductPage'
import { ShopPage } from './pages/ShopPage'
import { AuthProvider } from './state/auth'
import { CartProvider, useCart } from './state/cart'
import { SavedProvider } from './state/saved'
import { SiteProvider } from './state/site'

// Code-split admin and secondary flows so shoppers download less JS on initial load.
const AdminApp = lazy(() => import('./admin/AdminApp'))
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })))
const AccountPage = lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })))
const ThanksPage = lazy(() => import('./pages/ThanksPage').then((m) => ({ default: m.ThanksPage })))

function Page() {
  const { pathname } = useRouter()
  if (pathname === '/') return <HomePage />
  if (pathname === '/shop') return <ShopPage />
  if (pathname === '/checkout') return <CheckoutPage />
  if (pathname === '/order/thanks') return <ThanksPage />
  if (pathname === '/account') return <AccountPage />
  const product = matchPath('/products/:slug', pathname)
  if (product) return <ProductPage key={product.slug} slug={product.slug} />
  return <NotFoundPage />
}

function Layout() {
  const { pathname, search } = useRouter()
  const cart = useCart()
  const { t } = useI18n()
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const closeSearch = useCallback(() => setSearchOpen(false), [])

  // Close overlays whenever the page changes.
  useEffect(() => {
    setMenuOpen(false)
    setSearchOpen(false)
  }, [pathname, search])

  // Keep the page behind an open panel from scrolling.
  const locked = searchOpen || menuOpen || cart.isOpen
  useEffect(() => {
    document.body.style.overflow = locked ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [locked])

  return (
    <div className="site">
      <a href="#main" className="skip-link">
        {t.common.skipToContent}
      </a>
      <Header onSearch={() => setSearchOpen(true)} onMenu={() => setMenuOpen(true)} />
      <main id="main">
        <Suspense fallback={<section className="ctn sec" aria-busy="true" />}>
          <Page />
        </Suspense>
      </main>
      <Footer />
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}
      {searchOpen && <SearchOverlay onClose={closeSearch} />}
      {cart.isOpen && <CartDrawer />}
    </div>
  )
}

function Storefront({ session }: { session: number }) {
  return (
    <SiteProvider>
      <CartProvider version={session}>
        <SavedProvider>
          <Layout />
        </SavedProvider>
      </CartProvider>
    </SiteProvider>
  )
}

function Root() {
  const { pathname } = useRouter()
  // Bumped on sign-in and sign-out so the bag reloads for the new owner.
  const [session, setSession] = useState(0)
  const onSessionChange = useCallback(() => setSession((value) => value + 1), [])
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
  return (
    <AuthProvider onSignedIn={onSessionChange}>
      {isAdmin ? (
        <Suspense fallback={<div className="min-h-screen bg-stone-50" />}>
          <AdminApp />
        </Suspense>
      ) : (
        <Storefront session={session} />
      )}
    </AuthProvider>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <RouterProvider>
          <Root />
        </RouterProvider>
      </I18nProvider>
    </ErrorBoundary>
  )
}
