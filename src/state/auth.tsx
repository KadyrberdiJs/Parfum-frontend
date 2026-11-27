import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, onAccessExpired, setAccessToken } from '../lib/api'
import type { User } from '../lib/types'

// The access token lives in memory only. The refresh token is kept in localStorage so a reload keeps the
// customer signed in; moving it to an httpOnly cookie set by the API would be safer (see README).
const REFRESH_KEY = 'gladius.refresh'

type Tokens = { accessToken: string; refreshToken: string }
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
  const refreshToken = localStorage.getItem(REFRESH_KEY)
  if (!refreshToken) return Promise.resolve(null)
  refreshing = api<Tokens>('/auth/refresh', { method: 'POST', token: refreshToken })
    .then((tokens) => {
      localStorage.setItem(REFRESH_KEY, tokens.refreshToken)
      setAccessToken(tokens.accessToken)
      return tokens.accessToken
    })
    .catch(() => {
      localStorage.removeItem(REFRESH_KEY)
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
      if (event.key !== REFRESH_KEY) return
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
      localStorage.setItem(REFRESH_KEY, tokens.refreshToken)
      setAccessToken(tokens.accessToken)
      // Move anything added to the bag as a guest into the account's bag.
      await api('/cart/merge', { method: 'POST' }).catch(() => undefined)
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
    const refreshToken = localStorage.getItem(REFRESH_KEY)
    if (refreshToken) await api('/auth/logout', { method: 'POST', token: refreshToken }).catch(() => undefined)
    localStorage.removeItem(REFRESH_KEY)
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
