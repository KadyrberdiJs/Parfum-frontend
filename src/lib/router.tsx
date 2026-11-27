// A small History API router: enough for this storefront without an extra dependency.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react'

type Location = { pathname: string; search: string; hash: string }
type NavigateOptions = { replace?: boolean; state?: unknown; scroll?: boolean }

type RouterValue = Location & {
  navigate: (to: string, options?: NavigateOptions) => void
}

const RouterContext = createContext<RouterValue | null>(null)

const SAFE_EXTERNAL = /^(https?:\/\/|mailto:|tel:)/i

export function isSafeInternalPath(path: string | null | undefined): path is string {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function readLocation(): Location {
  return {
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
  }
}

// Scrolls to #anchor once the new page has rendered, otherwise to the top.
function scrollAfterNavigation(hash: string) {
  requestAnimationFrame(() => {
    const target = hash ? document.getElementById(safeDecode(hash.slice(1))) : null
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else window.scrollTo({ top: 0 })
  })
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState(readLocation)

  useEffect(() => {
    const onPop = () => setLocation(readLocation())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // A hash on first load (/#gift) scrolls once the page is there; later navigations scroll in navigate().
  const [initialHash] = useState(() => window.location.hash)
  useEffect(() => {
    if (initialHash) scrollAfterNavigation(initialHash)
  }, [initialHash])

  const navigate = useCallback((to: string, options: NavigateOptions = {}) => {
    if (!isSafeInternalPath(to) && !SAFE_EXTERNAL.test(to)) return
    const url = new URL(to, window.location.href)
    if (url.origin !== window.location.origin) {
      if (SAFE_EXTERNAL.test(url.href)) window.location.href = url.href
      return
    }
    const next = url.pathname + url.search + url.hash
    if (options.replace) window.history.replaceState(options.state ?? null, '', next)
    else window.history.pushState(options.state ?? null, '', next)
    setLocation(readLocation())
    if (options.scroll !== false) scrollAfterNavigation(url.hash)
  }, [])

  const value = useMemo(() => ({ ...location, navigate }), [location, navigate])
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
}

export function useRouter() {
  const value = useContext(RouterContext)
  if (!value) throw new Error('useRouter must be used inside RouterProvider')
  return value
}

export function useSearchParams() {
  const { search, pathname, navigate } = useRouter()
  const params = useMemo(() => new URLSearchParams(search), [search])
  const setParams = useCallback(
    (next: Record<string, string | null | undefined>, options: NavigateOptions = {}) => {
      const merged = new URLSearchParams(search)
      for (const [key, value] of Object.entries(next)) {
        if (value === null || value === undefined || value === '') merged.delete(key)
        else merged.set(key, value)
      }
      const query = merged.toString()
      navigate(`${pathname}${query ? `?${query}` : ''}`, { scroll: false, ...options })
    },
    [search, pathname, navigate],
  )
  return [params, setParams] as const
}

// Matches "/products/:slug" against a path and returns its params, or null.
export function matchPath(pattern: string, pathname: string): Record<string, string> | null {
  const patternParts = pattern.split('/').filter(Boolean)
  const pathParts = pathname.split('/').filter(Boolean)
  if (patternParts.length !== pathParts.length) return null
  const params: Record<string, string> = {}
  for (const [index, part] of patternParts.entries()) {
    if (part.startsWith(':')) params[part.slice(1)] = safeDecode(pathParts[index])
    else if (part !== pathParts[index]) return null
  }
  return params
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; replace?: boolean }

export function Link({ to, replace, onClick, children, ...rest }: LinkProps) {
  const { navigate } = useRouter()
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event)
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      rest.target === '_blank'
    )
      return
    event.preventDefault()
    navigate(to, { replace })
  }
  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  )
}

// Internal paths use the router; safe external links open in a new tab.
export function SmartLink({ to, children, ...rest }: Omit<LinkProps, 'to'> & { to: string }) {
  if (isSafeInternalPath(to)) return <Link to={to} {...rest}>{children}</Link>
  if (!SAFE_EXTERNAL.test(to)) return <span className={rest.className}>{children}</span>
  return (
    <a href={to} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  )
}
