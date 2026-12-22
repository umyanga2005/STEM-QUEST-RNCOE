/**
 * Unified Admin Console API Client (v2.0.0).
 *
 * Talks exclusively to `/api/admin/*` using BOTH the HttpOnly staff session
 * cookie (`credentials: 'include'`) and optional Supabase Auth Bearer token.
 * Never queries Supabase directly from the browser for admin data.
 */

import { adminSessionStorage } from '../../admin-auth/auth/admin-session.js'

const BASE = '/api/admin'

export class AdminConsoleError extends Error {
  constructor(status, payload) {
    super(payload?.message ?? `Request failed (${status})`)
    this.name = 'AdminConsoleError'
    this.status = status
    this.code = payload?.code ?? null
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const token = adminSessionStorage.read()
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
    throw new AdminConsoleError(resp.status, parsed?.error)
  }
  return parsed
}

export const consoleApiClient = Object.freeze({
  // Students & Per-Student Quiz Profile / Special Access
  listStudents({ q = '', limit = 25, offset = 0 } = {}) {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    params.set('limit', String(limit))
    params.set('offset', String(offset))
    return request(`/students?${params.toString()}`)
  },
  getStudentDetail(id) {
    return request(`/students/${encodeURIComponent(id)}`)
  },
  updateQuizProfile(id, quizProfile) {
    return request(`/students/${encodeURIComponent(id)}/quiz-profile`, {
      method: 'PUT',
      body: { quizProfile },
    })
  },
  grantSpecialAccess(id, { streamId, levelId = null, reason }) {
    return request(`/students/${encodeURIComponent(id)}/special-access`, {
      method: 'POST',
      body: { streamId, levelId, reason },
    })
  },
  revokeSpecialAccess(id, grantId) {
    return request(`/students/${encodeURIComponent(id)}/special-access/${encodeURIComponent(grantId)}`, {
      method: 'DELETE',
    })
  },
  abandonSession(id, sessionId) {
    return request(`/students/${encodeURIComponent(id)}/sessions/${encodeURIComponent(sessionId)}/abandon`, {
      method: 'POST',
      body: {},
    })
  },
  resetStudentQuizData(id, { scope = 'all' } = {}) {
    return request(`/students/${encodeURIComponent(id)}/reset`, {
      method: 'POST',
      body: { scope },
    })
  },

  // Analytics, Leaderboards & Achievements
  getProgress() {
    return request('/progress')
  },
  getLeaderboards() {
    return request('/leaderboards')
  },
  getAchievements() {
    return request('/achievements')
  },
  verifyCertificate(code) {
    return request('/achievements/verify', { method: 'POST', body: { code } })
  },

  // Gameplay & Exhibition Settings + Diagnostics + Staff Role Accounts
  getSettings() {
    return request('/settings')
  },
  getDiagnostics({ refresh = false } = {}) {
    return request(`/diagnostics${refresh ? '?refresh=1' : ''}`)
  },
  updateSettings(settings) {
    return request('/settings', { method: 'PUT', body: { settings } })
  },
  listStaff() {
    return request('/staff')
  },
  createStaff(payload) {
    return request('/staff', { method: 'POST', body: payload })
  },
  updateStaff(id, payload) {
    return request(`/staff/${encodeURIComponent(id)}`, { method: 'PUT', body: payload })
  },
  deleteStaff(id) {
    return request(`/staff/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
})

export default consoleApiClient
