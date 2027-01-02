// Dev: the API is on the same host as the page, port 8080 (works from a phone on the LAN).
// Production: same origin (""), because Cloudflare Pages forwards /api/* to the API; set VITE_API_URL only to point elsewhere.
const BASE: string = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : `${location.protocol}//${location.hostname}:8080`)

export class ApiError extends Error {
  status: number
  code: string
  field?: string
  constructor(status: number, code: string, message: string, field?: string) {
    super(message)
    this.status = status
    this.code = code
    this.field = field
  }
}

let accessToken: string | null = null
let refreshing: Promise<string | null> | null = null
let onSessionLost: (() => void) | null = null

export const setAccessToken = (t: string | null) => { accessToken = t }
export const setSessionLostHandler = (fn: () => void) => { onSessionLost = fn }
const apiUrl = (path: string) => `${BASE}${path}`

/** Exchanges the httpOnly refresh cookie for a new access token. Shared so parallel 401s refresh once. */
export function refreshSession(): Promise<string | null> {
  const call = () => fetch(apiUrl('/api/auth/refresh'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-Zimbro-Client': 'web' },
  })
    .then(async (r) => {
      if (!r.ok) return null
      const body = (await r.json()) as { accessToken: string }
      accessToken = body.accessToken
      return accessToken
    })
    .catch(() => null)
  // Tabs share the refresh cookie: one refreshes at a time, so the next one sends the cookie the first just received.
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  refreshing ??= (locks ? locks.request('zimbro-refresh', call) : call()).finally(() => { refreshing = null })
  return refreshing
}

async function parseError(res: Response): Promise<ApiError> {
  try {
    const b = (await res.json()) as { code?: string; message?: string; field?: string }
    return new ApiError(res.status, b.code ?? 'error', b.message ?? res.statusText, b.field)
  } catch {
    return new ApiError(res.status, 'error', res.statusText)
  }
}

export async function api<T = void>(path: string, init: RequestInit & { json?: unknown } = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers)
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  let body = init.body
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(init.json)
  }
  const res = await fetch(apiUrl(path), { ...init, headers, body, credentials: 'include' })
  if (res.status === 401 && retry && !path.startsWith('/api/auth/')) {
    const t = await refreshSession()
    if (t) return api<T>(path, init, false)
    onSessionLost?.()
  }
  if (!res.ok) throw await parseError(res)
  if (res.status === 204 || res.headers.get('content-length') === '0') return undefined as T
  const type = res.headers.get('content-type') ?? ''
  return (type.includes('application/json') ? await res.json() : undefined) as T
}

export async function fetchBlob(path: string, retry = true): Promise<Blob | null> {
  const headers = new Headers()
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const res = await fetch(apiUrl(path), { headers, credentials: 'include' })
  // the app may open before the session is renewed (instant open): renew once and try again
  if (res.status === 401 && retry && (await refreshSession())) return fetchBlob(path, false)
  return res.ok ? res.blob() : null
}
