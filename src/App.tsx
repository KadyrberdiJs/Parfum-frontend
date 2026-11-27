import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { CartDrawer } from './components/CartDrawer'
import { Footer } from './components/Footer'
import { Header, MobileMenu } from './components/Header'
import { SearchOverlay } from './components/SearchOverlay'
import { matchPath, RouterProvider, useRouter } from './lib/router'
import { AccountPage } from './pages/AccountPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProductPage } from './pages/ProductPage'
import { ShopPage } from './pages/ShopPage'
import { ThanksPage } from './pages/ThanksPage'
import { AuthProvider } from './state/auth'
import { CartProvider, useCart } from './state/cart'
import { SavedProvider } from './state/saved'
import { SiteProvider } from './state/site'

// The admin panel is its own bundle, so shoppers never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'))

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
  }, [locked])

  return (
    <div className="site">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header onSearch={() => setSearchOpen(true)} onMenu={() => setMenuOpen(true)} />
      <main id="main">
        <Page />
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
    <RouterProvider>
      <Root />
    </RouterProvider>
  )
}
