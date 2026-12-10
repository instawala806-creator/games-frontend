// Single place every request to the backend goes through.
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(status, code, message, fields, details) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
    this.details = details
  }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const hasBody = method !== 'GET' && method !== 'HEAD'
  let res
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
      body: hasBody ? JSON.stringify(body ?? {}) : undefined,
      signal,
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new ApiError(0, 'NETWORK', 'Cannot reach the game server. Check your connection and try again.')
  }
  if (res.status === 204) return null
  let data = null
  try {
    data = await res.json()
  } catch {
    /* non-JSON response */
  }
  if (!res.ok) {
    const e = data?.error
    // A signed-in request was refused: the session ended (expired, password
    // changed elsewhere, or suspended). Let the auth layer react once.
    if ((res.status === 401 || e?.code === 'ACCOUNT_SUSPENDED') && !path.startsWith('/auth/')) {
      window.dispatchEvent(new CustomEvent('ng:session-ended', { detail: e?.message }))
    }
    throw new ApiError(res.status, e?.code ?? `HTTP_${res.status}`, e?.message ?? 'Something went wrong.', e?.fields, e?.details)
  }
  return data
}

export const formatCoins = (n) => new Intl.NumberFormat('en-US').format(Math.round(n ?? 0))
