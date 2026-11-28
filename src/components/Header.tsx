import { useEffect, useMemo } from 'react'
import { LangSwitch, useI18n } from '../i18n'
import { Link, useRouter } from '../lib/router'
import { useAuth } from '../state/auth'
import { useCart } from '../state/cart'
import { useSaved } from '../state/saved'
import { useSite } from '../state/site'
import { Icon } from './Icon'
import { LogoRow } from './Logo'
import { buildNav, type NavItem } from './navigation'

function useNav() {
  const { categories, collections } = useSite()
  const { t, tr } = useI18n()
  return useMemo(() => buildNav(categories, collections, t, tr), [categories, collections, t, tr])
}

function isActive(item: NavItem, pathname: string, search: string) {
  return item.match ? item.match(pathname, new URLSearchParams(search)) : false
}

export function Header({ onSearch, onMenu }: { onSearch: () => void; onMenu: () => void }) {
  const { pathname, search } = useRouter()
  const { user } = useAuth()
  const { count, open } = useCart()
  const saved = useSaved()
  const nav = useNav()
  const { t } = useI18n()

  return (
    <>
      <header className="logo-row">
        <div className="lr-left">
          <button className="icon-btn mob" aria-label={t.nav.openMenu} onClick={onMenu}>
            <Icon name="menu" size={24} />
          </button>
        </div>
        <Link to="/" className="logo-link" aria-label={t.nav.homeLink}>
          <LogoRow className="logo-box" />
        </Link>
        <div className="lr-right">
          <button className="icon-btn mob" aria-label={t.nav.search} onClick={onSearch}>
            <Icon name="search" />
          </button>
          <button className="icon-btn mob" aria-label={t.nav.bag(count)} onClick={open}>
            <Icon name="bag" />
            {count > 0 && <span className="badge">{count}</span>}
          </button>
        </div>
      </header>
      <div className="nav-row desk-block">
        <div className="ctn nav-in">
          <div>
            <button className="search-link" onClick={onSearch}>
              <Icon name="search" size={18} />
              {t.nav.search}
            </button>
          </div>
          <nav className="nav" aria-label={t.nav.main}>
            {nav.map((item) => {
              const active = isActive(item, pathname, search)
              return (
                <Link key={item.to} to={item.to} className={`nav-a${item.highlight ? ' hl' : ''}${active ? ' on' : ''}`} aria-current={active ? 'page' : undefined}>
                  {item.label}
                </Link>
              )
            })}
          </nav>
          <div className="nav-icons">
            <LangSwitch className="nav-lang" />
            <Link to="/account" className="icon-btn" aria-label={user ? t.nav.myAccount : t.nav.myOrders}>
              <Icon name="user" />
            </Link>
            <Link to="/shop?saved=1" className="icon-btn" aria-label={t.nav.savedAria(saved.ids.length)}>
              <Icon name="bookmark" />
              {saved.ids.length > 0 && <span className="badge">{saved.ids.length}</span>}
            </Link>
            <button className="icon-btn" aria-label={t.nav.bag(count)} onClick={open}>
              <Icon name="bag" />
              {count > 0 && <span className="badge">{count}</span>}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

export function MobileMenu({ onClose }: { onClose: () => void }) {
  const nav = useNav()
  const { user } = useAuth()
  const saved = useSaved()
  const { t } = useI18n()

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <button className="scrim" aria-label={t.nav.closeMenu} onClick={onClose} />
      <div className="menu" role="dialog" aria-modal="true" aria-label={t.nav.menu}>
        <div className="menu-head">
          <LogoRow className="menu-logo" />
          <button className="icon-btn" aria-label={t.nav.closeMenu} onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label={t.nav.mobile} className="menu-body">
          {nav.map((item) => (
            <Link key={item.to} to={item.to} className={`menu-link${item.highlight ? ' hl' : ''}`} onClick={onClose}>
              {item.label}
              <Icon name="right" size={14} />
            </Link>
          ))}
          <div className="menu-extra">
            <Link to="/account" onClick={onClose}>
              <Icon name="user" />
              {user ? t.nav.myAccount : t.nav.myOrders}
            </Link>
            <Link to="/shop?saved=1" onClick={onClose}>
              <Icon name="bookmark" />
              {t.nav.saved(saved.ids.length)}
            </Link>
            <a href="https://www.instagram.com/gladius_fragrance/" target="_blank" rel="noopener noreferrer">
              <Icon name="instagram" />
              {t.common.contactUs}
            </a>
          </div>
          <LangSwitch className="menu-lang" />
        </nav>
        <p className="ttl menu-foot">{t.meta.quote}</p>
      </div>
    </>
  )
}
