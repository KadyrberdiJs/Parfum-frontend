import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, onAccessExpired, setAccessToken } from '../lib/api'
import type { User } from '../lib/types'

// The access token lives in memory only. The refresh token is an httpOnly cookie set by the API, so page
// scripts never see it. localStorage holds only a non-secret "signed in" flag: it saves guests a pointless
// refresh call on every load and keeps sign-in and sign-out synchronized across open tabs.
const SESSION_KEY = 'gladius.session'
// Where older builds kept the refresh token itself; removed on load.
const LEGACY_REFRESH_KEY = 'gladius.refresh'

type Tokens = { accessToken: string }
type RegisterInput = { fullName: string; username: string; email?: string; password: string }

type AuthValue = {
  user: User | null
  ready: boolean
  login: (username: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

let refreshing: Promise<string | null> | null = null

// One refresh at a time: parallel 401s share the same request.
function refreshTokens(): Promise<string | null> {
  if (refreshing) return refreshing
  if (!localStorage.getItem(SESSION_KEY)) return Promise.resolve(null)
  // token: null — the refresh cookie authenticates this call, not the (expired) access token.
  refreshing = api<Tokens>('/auth/refresh', { method: 'POST', token: null })
    .then((tokens) => {
      setAccessToken(tokens.accessToken)
      return tokens.accessToken
    })
    .catch(() => {
      localStorage.removeItem(SESSION_KEY)
      setAccessToken(null)
      return null
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

export function AuthProvider({ children, onSignedIn }: { children: ReactNode; onSignedIn?: () => void }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    localStorage.removeItem(LEGACY_REFRESH_KEY)
    onAccessExpired(async () => {
      const token = await refreshTokens()
      if (!token) setUser(null)
      return token
    })
    refreshTokens()
      .then((token) => (token ? api<User>('/users/me') : null))
      .then((me) => setUser(me))
      .catch(() => setUser(null))
      .finally(() => setReady(true))
  }, [])

  // Keep sign-out and sign-in synchronized across open browser tabs.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SESSION_KEY) return
      if (!event.newValue) {
        setAccessToken(null)
        setUser(null)
        onSignedIn?.()
      } else if (!event.oldValue) {
        refreshTokens()
          .then((token) => (token ? api<User>('/users/me') : null))
          .then((me) => {
            setUser(me)
            onSignedIn?.()
          })
          .catch(() => setUser(null))
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [onSignedIn])

  const startSession = useCallback(
    async (tokens: Tokens) => {
      localStorage.setItem(SESSION_KEY, '1')
      setAccessToken(tokens.accessToken)
      // Move anything added to the bag or ordered as a guest into the account.
      await api('/cart/merge', { method: 'POST' }).catch(() => undefined)
      await api('/orders/claim', { method: 'POST' }).catch(() => undefined)
      setUser(await api<User>('/users/me'))
      onSignedIn?.()
    },
    [onSignedIn],
  )

  const login = useCallback(
    async (username: string, password: string) => {
      const tokens = await api<Tokens>('/auth/login', { method: 'POST', body: { username, password } })
      await startSession(tokens)
    },
    [startSession],
  )

  const register = useCallback(
    async (input: RegisterInput) => {
      await api('/users', { method: 'POST', body: { ...input, email: input.email || undefined } })
      await login(input.username, input.password)
    },
    [login],
  )

  const logout = useCallback(async () => {
    // The API revokes the refresh cookie's session and clears the cookie.
    await api('/auth/logout', { method: 'POST', token: null }).catch(() => undefined)
    localStorage.removeItem(SESSION_KEY)
    setAccessToken(null)
    setUser(null)
    onSignedIn?.()
  }, [onSignedIn])

  const value = useMemo(() => ({ user, ready, login, register, logout }), [user, ready, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
