// Thin fetch wrapper for the NestJS API (served under /api by the Vite proxy).
import { getLocale, getMessages } from '../i18n'

export class ApiError extends Error {
  status: number
  data: unknown
  messages: string[]

  constructor(message: string, status: number, data: unknown, messages: string[] = [message]) {
    super(message)
    this.status = status
    this.data = data
    this.messages = messages
  }
}

let accessToken: string | null = null
let refreshAccess: (() => Promise<string | null>) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

// Called once by the auth provider; used to retry a request after the access token expires.
export function onAccessExpired(handler: () => Promise<string | null>) {
  refreshAccess = handler
}

type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  token?: string | null
  signal?: AbortSignal
  retry?: boolean
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { method = 'GET', body, signal, retry = true } = options
  const token = options.token !== undefined ? options.token : accessToken
  // The API answers errors in this language.
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': getLocale() }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  // Required by the API for cart and checkout writes (blocks cross-site form posts).
  if (method !== 'GET') headers['X-Cart-Request'] = '1'
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
    signal,
  })

  if (response.status === 401 && retry && options.token === undefined && accessToken && refreshAccess) {
    const fresh = await refreshAccess()
    if (fresh) return api<T>(path, { ...options, retry: false })
  }

  const text = await response.text()
  const data: unknown = text ? safeJson(text) : null
  if (!response.ok) {
    const messages = errorMessages(data, response.status)
    throw new ApiError(messages.join('. '), response.status, data, messages)
  }
  return data as T
}

// Multipart upload (images). The browser sets the multipart boundary itself.
export async function apiUpload<T>(path: string, form: FormData, method: 'POST' | 'PUT' = 'PUT', retry = true): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': getLocale(), 'X-Cart-Request': '1' }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  const response = await fetch(`/api${path}`, { method, headers, body: form, credentials: 'same-origin' })
  if (response.status === 401 && retry && accessToken && refreshAccess) {
    const fresh = await refreshAccess()
    if (fresh) return apiUpload<T>(path, form, method, false)
  }
  const text = await response.text()
  const data: unknown = text ? safeJson(text) : null
  if (!response.ok) {
    const messages = errorMessages(data, response.status)
    throw new ApiError(messages.join('. '), response.status, data, messages)
  }
  return data as T
}

function safeJson(text: string) {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

// The API translates its messages (see Accept-Language above). A 5xx may come from a proxy, so it
// always gets the storefront's own wording.
function errorMessages(data: unknown, status: number): string[] {
  if (status >= 500) return [getMessages().errors.server]
  if (data && typeof data === 'object' && 'message' in data) {
    const message = (data as { message: unknown }).message
    if (Array.isArray(message)) {
      const list = message.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      if (list.length) return list
    }
    if (typeof message === 'string' && message.trim()) return [message]
  }
  return [getMessages().errors.request]
}
