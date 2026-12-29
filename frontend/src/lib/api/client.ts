export const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1').replace(/\/$/, '')

/** Where the app runs. Pre-rendering has no address, and there BASE_URL is always complete. */
export const siteOrigin = () => (typeof window === 'undefined' ? 'http://localhost' : window.location.origin)

// Pre-rendering runs outside a browser, where nothing is stored.
const read = (key: string) => (typeof window === 'undefined' ? null : localStorage.getItem(key))

const TOKEN_KEY = 'sm_token'

export const tokenStore = {
  get: () => read(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export const CART_SESSION_KEY = 'sm_cart_session'

/**
 * Guest cart identifier; the server-side cart is bound to this value.
 */
export const cartSessionStore = {
  get: () => read(CART_SESSION_KEY),
  set: (value: string) => localStorage.setItem(CART_SESSION_KEY, value),
}

export class ApiError extends Error {
  status: number
  errors?: Record<string, string[]>

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

type Query = Record<string, string | number | undefined>

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Query
  body?: unknown
  signal?: AbortSignal
  /**
   * Set to false for public reads, which never use the cart. Without that header the
   * browser can skip the extra permission request (CORS preflight) before each one.
   */
  cart?: boolean
}

export async function api<T>(path: string, { method = 'GET', query, body, signal, cart = true }: RequestOptions = {}): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`, siteOrigin())
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined) url.searchParams.set(key, String(value))
  })

  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`
  const cartSession = cartSessionStore.get()
  if (cart && cartSession) headers['X-Cart-Session'] = cartSession
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(url, { method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError('Could not reach the server.', 0)
  }

  if (response.status === 204) return undefined as T

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(payload?.message ?? 'Unknown server error.', response.status, payload?.errors)
  }
  if (payload === null) throw new ApiError('The server response is not valid.', response.status)
  return payload as T
}
