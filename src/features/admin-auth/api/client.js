/**
 * Admin auth — browser API client (Task 5.9 + v2.0.0 Built-In Role Logins).
 *
 * Talks to `/api/admin/*` with `credentials: 'include'` (so HttpOnly staff
 * cookies flow automatically) and optional Bearer token when signed in via
 * Supabase Auth.
 */

const BASE = '/api/admin'

export class AdminApiError extends Error {
  constructor(status, payload) {
    super(payload?.message ?? `Request failed (${status})`)
    this.name = 'AdminApiError'
    this.status = status
    this.code = payload?.code ?? null
  }
}

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers['authorization'] = `Bearer ${token}`
  if (body !== undefined) headers['content-type'] = 'application/json'
  const resp = await fetch(`${BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const parsed = await resp.json().catch(() => null)
  if (!resp.ok) {
    throw new AdminApiError(resp.status, parsed?.error)
  }
  return parsed
}

export const adminApiClient = Object.freeze({
  getAuthStatus() {
    return request('/auth/status')
  },
  staffSetup(body) {
    return request('/auth/setup', { method: 'POST', body })
  },
  staffLogin(body) {
    return request('/auth/login', { method: 'POST', body })
  },
  staffLogout() {
    return request('/auth/logout', { method: 'POST', body: {} })
  },
  /** Safe admin identity: `{ admin: { id, displayName, role, authMethod? } }`. */
  getMe(token) {
    return request('/me', { token })
  },
  listStaff(token) {
    return request('/staff', { token })
  },
  createStaff(token, body) {
    return request('/staff', { method: 'POST', token, body })
  },
  updateStaff(token, id, body) {
    return request(`/staff/${encodeURIComponent(id)}`, { method: 'PUT', token, body })
  },
  deleteStaff(token, id) {
    return request(`/staff/${encodeURIComponent(id)}`, { method: 'DELETE', token })
  },
})

export default adminApiClient