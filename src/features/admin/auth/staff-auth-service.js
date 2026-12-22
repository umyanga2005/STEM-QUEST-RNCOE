/**
 * Admin — Built-in Exhibition Staff Role Auth Service (v2.0.0).
 *
 * Provides real server-side staff authentication (`superadmin`, `coordinator`,
 * `reviewer`) alongside Supabase Auth:
 *   - Password hashing with Node `crypto.scryptSync` + 16-byte random salt
 *     and `crypto.timingSafeEqual` comparison.
 *   - Signed stateless HMAC-SHA256 session tokens (`sqstaff.<payload>.<sig>`)
 *     backed by `ADMIN_SESSION_SECRET` (or a generated CSPRNG runtime secret).
 *   - Zero hardcoded passwords: accounts come from `ADMIN_BOOTSTRAP_*` env
 *     vars or the First-Run Setup endpoint (`POST /api/admin/auth/setup`) when
 *     no staff account exists yet, and persist to `game_settings` (Supabase)
 *     or in-memory store (demo/hybrid).
 */

import { randomBytes, scryptSync, timingSafeEqual, createHmac } from 'node:crypto'
import { adminError } from '../errors.js'

export const STAFF_TOKEN_PREFIX = 'sqstaff.'
export const STAFF_COOKIE_NAME = 'stemquest_staff_session'
export const ALLOWED_STAFF_ROLES = Object.freeze(['superadmin', 'coordinator', 'reviewer'])
const DEFAULT_TTL_SECONDS = 8 * 3600 // 8 hours for exhibition day

function toBase64Url(input) {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input)
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4))
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString('utf8')
}

export function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 6) {
    throw new Error('Password must be at least 6 characters.')
  }
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false
  const parts = storedHash.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, hexDigest] = parts
  try {
    const candidate = scryptSync(password, salt, 64)
    const expected = Buffer.from(hexDigest, 'hex')
    if (candidate.length !== expected.length) return false
    return timingSafeEqual(candidate, expected)
  } catch {
    return false
  }
}

export function normalizeUsername(raw) {
  return String(raw ?? '').trim().toLowerCase()
}

export function parseStaffCookie(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null
  const pairs = cookieHeader.split(';')
  for (const pair of pairs) {
    const idx = pair.indexOf('=')
    if (idx === -1) continue
    const name = pair.slice(0, idx).trim()
    if (name === STAFF_COOKIE_NAME) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim())
      } catch {
        return pair.slice(idx + 1).trim()
      }
    }
  }
  return null
}

export function formatStaffCookie(
  token,
  { maxAge = DEFAULT_TTL_SECONDS, secure = false, sameSiteNone = false } = {}
) {
  const useCrossSite = Boolean(secure || sameSiteNone)
  const parts = [
    `${STAFF_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/api/admin',
    'HttpOnly',
    useCrossSite ? 'SameSite=None' : 'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ]
  if (useCrossSite) {
    parts.push('Secure')
    parts.push('Partitioned')
  }
  return parts.join('; ')
}

export function formatClearStaffCookie({ secure = false, sameSiteNone = false } = {}) {
  const useCrossSite = Boolean(secure || sameSiteNone)
  const parts = [
    `${STAFF_COOKIE_NAME}=`,
    'Path=/api/admin',
    'HttpOnly',
    useCrossSite ? 'SameSite=None' : 'SameSite=Lax',
    'Max-Age=0',
  ]
  if (useCrossSite) {
    parts.push('Secure')
    parts.push('Partitioned')
  }
  return parts.join('; ')
}

export class MemoryStaffStore {
  constructor(initialAccounts = []) {
    this.accounts = [...initialAccounts]
  }

  async loadAccounts() {
    return [...this.accounts]
  }

  async saveAccounts(accounts) {
    this.accounts = [...accounts]
    return [...this.accounts]
  }
}

export class SupabaseStaffStore {
  constructor({ client }) {
    this.client = client
    this.cache = null
    this.cacheExpiresAt = 0
    this.fallbackAccounts = []
  }

  async loadAccounts() {
    if (this.cache && Date.now() < this.cacheExpiresAt) {
      return [...this.cache]
    }
    try {
      const { data, error } = await this.client
        .from('game_settings')
        .select('value')
        .eq('key', 'admin.staff_accounts')
        .maybeSingle()
      if (error) {
        console?.warn?.(`[STEM QUEST] Staff store read fallback: ${error.message}`)
        return [...this.fallbackAccounts]
      }
      const list = Array.isArray(data?.value) ? data.value : []
      this.cache = list
      this.fallbackAccounts = list
      this.cacheExpiresAt = Date.now() + 15_000
      return [...list]
    } catch (err) {
      console?.warn?.(`[STEM QUEST] Staff store exception fallback: ${err?.message || err}`)
      return [...this.fallbackAccounts]
    }
  }

  async saveAccounts(accounts) {
    this.fallbackAccounts = [...accounts]
    this.cache = [...accounts]
    this.cacheExpiresAt = Date.now() + 15_000
    try {
      const { error } = await this.client
        .from('game_settings')
        .upsert(
          {
            key: 'admin.staff_accounts',
            value: accounts,
            description: 'Built-in exhibition staff logins (scrypt-hashed).',
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        )
      if (error) {
        console?.warn?.(`[STEM QUEST] Staff store write fallback: ${error.message}`)
      }
    } catch (err) {
      console?.warn?.(`[STEM QUEST] Staff store write exception fallback: ${err?.message || err}`)
    }
    return [...accounts]
  }
}

function resolveDefaultStaffSecret() {
  const explicit = process.env.ADMIN_SESSION_SECRET
  if (explicit && explicit.trim()) return explicit.trim()
  const anchor =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL
  if (anchor) {
    return createHmac('sha256', anchor).update('stemquest-staff-session-v2').digest('hex')
  }
  if (!resolveDefaultStaffSecret._ephemeral) {
    resolveDefaultStaffSecret._ephemeral = randomBytes(32).toString('hex')
  }
  return resolveDefaultStaffSecret._ephemeral
}

export class StaffAuthService {
  constructor({
    store = new MemoryStaffStore(),
    secret = resolveDefaultStaffSecret(),
    ttlSeconds = DEFAULT_TTL_SECONDS,
    supabaseAuthAvailable = false,
  } = {}) {
    this.store = store
    this.secret = secret
    this.ttlSeconds = ttlSeconds
    this.supabaseAuthAvailable = supabaseAuthAvailable
    this.bootstrapped = false
  }

  async ensureBootstrapped() {
    if (this.bootstrapped) return
    const envUser = normalizeUsername(
      process.env.ADMIN_BOOTSTRAP_USERNAME || process.env.ADMIN_BOOTSTRAP_EMAIL
    )
    const envPass = process.env.ADMIN_BOOTSTRAP_PASSWORD
    if (!envUser || !envPass || envPass.length < 6) {
      this.bootstrapped = true
      return
    }

    const existing = await this.store.loadAccounts()
    this.bootstrapped = true
    if (existing.length > 0) return

    const envRole = ALLOWED_STAFF_ROLES.includes(process.env.ADMIN_BOOTSTRAP_ROLE)
      ? process.env.ADMIN_BOOTSTRAP_ROLE
      : 'superadmin'
    const displayName = (process.env.ADMIN_BOOTSTRAP_NAME || 'Exhibition Super Admin').trim()

    await this.store.saveAccounts([
      {
        id: 'staff-1',
        username: envUser,
        displayName,
        role: envRole,
        passwordHash: hashPassword(envPass),
        isActive: true,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
      },
    ])
  }

  isStaffToken(token) {
    return typeof token === 'string' && token.startsWith(STAFF_TOKEN_PREFIX)
  }

  issueToken(account) {
    const exp = Math.floor(Date.now() / 1000) + this.ttlSeconds
    const payload = toBase64Url(
      JSON.stringify({
        sub: account.id,
        username: account.username,
        displayName: account.displayName,
        role: account.role,
        exp,
      })
    )
    const body = `${STAFF_TOKEN_PREFIX}${payload}`
    const sig = toBase64Url(createHmac('sha256', this.secret).update(body).digest())
    return `${body}.${sig}`
  }

  async verifyToken(token) {
    if (!this.isStaffToken(token)) {
      throw adminError.invalidToken('invalid staff session token')
    }
    const dotIdx = token.lastIndexOf('.')
    if (dotIdx <= STAFF_TOKEN_PREFIX.length) {
      throw adminError.invalidToken('malformed staff session token')
    }
    const body = token.slice(0, dotIdx)
    const providedSig = token.slice(dotIdx + 1)
    const expectedSig = toBase64Url(createHmac('sha256', this.secret).update(body).digest())

    const bufA = Buffer.from(providedSig, 'utf8')
    const bufB = Buffer.from(expectedSig, 'utf8')
    if (bufA.length !== bufB.length || !timingSafeEqual(bufA, bufB)) {
      throw adminError.invalidToken('invalid staff session signature')
    }

    let claims
    try {
      claims = JSON.parse(fromBase64Url(body.slice(STAFF_TOKEN_PREFIX.length)))
    } catch {
      throw adminError.invalidToken('corrupt staff session claims')
    }
    if (!claims?.sub || !claims?.exp || claims.exp < Math.floor(Date.now() / 1000)) {
      throw adminError.invalidToken('staff session expired')
    }

    await this.ensureBootstrapped()
    const accounts = await this.store.loadAccounts()
    const account = accounts.find((a) => a.id === claims.sub)
    if (!account) {
      // Account might have been removed; or in multi-process dev fallback rely on signed claims only if store empty
      throw adminError.forbidden('staff account no longer exists')
    }
    if (account.isActive === false) {
      throw adminError.forbidden('staff account is disabled')
    }

    return {
      id: account.id,
      username: account.username,
      displayName: account.displayName,
      role: account.role,
      authSource: 'staff',
    }
  }

  async getPublicStatus() {
    await this.ensureBootstrapped()
    const accounts = await this.store.loadAccounts()
    const activeAdmins = accounts.filter((a) => a.isActive !== false)
    return {
      available: true,
      needsSetup: activeAdmins.length === 0,
      roles: ALLOWED_STAFF_ROLES,
      supabaseAvailable: Boolean(this.supabaseAuthAvailable),
    }
  }

  async setupInitialSuperAdmin({ username, displayName, password }) {
    await this.ensureBootstrapped()
    const accounts = await this.store.loadAccounts()
    if (accounts.some((a) => a.isActive !== false)) {
      throw adminError.forbidden('Initial administrator has already been configured.')
    }
    const cleanUser = normalizeUsername(username)
    if (!/^[a-z0-9.@_+-]{3,64}$/.test(cleanUser)) {
      return { error: 'Username or email must be 3–64 characters.' }
    }
    const cleanName = String(displayName ?? '').trim() || 'Exhibition Super Admin'
    if (typeof password !== 'string' || password.length < 6) {
      return { error: 'Password must be at least 6 characters.' }
    }

    const account = {
      id: 'staff-1',
      username: cleanUser,
      displayName: cleanName.slice(0, 64),
      role: 'superadmin',
      passwordHash: hashPassword(password),
      isActive: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    }
    await this.store.saveAccounts([account])
    const token = this.issueToken(account)
    return {
      admin: {
        id: account.id,
        username: account.username,
        displayName: account.displayName,
        role: account.role,
        authSource: 'staff',
      },
      token,
    }
  }

  async login({ username, password }) {
    await this.ensureBootstrapped()
    const cleanUser = normalizeUsername(username)
    const accounts = await this.store.loadAccounts()
    const account = accounts.find((a) => a.username === cleanUser)
    if (!account || !verifyPassword(password, account.passwordHash)) {
      throw adminError.invalidToken('Invalid staff username or password.')
    }
    if (account.isActive === false) {
      throw adminError.forbidden('This staff account is disabled.')
    }
    account.lastLoginAt = new Date().toISOString()
    await this.store.saveAccounts(accounts)
    const token = this.issueToken(account)
    return {
      admin: {
        id: account.id,
        username: account.username,
        displayName: account.displayName,
        role: account.role,
        authSource: 'staff',
      },
      token,
    }
  }

  async listStaff() {
    await this.ensureBootstrapped()
    const accounts = await this.store.loadAccounts()
    return accounts.map((a) => ({
      id: a.id,
      username: a.username,
      displayName: a.displayName,
      role: a.role,
      isActive: a.isActive !== false,
      createdAt: a.createdAt ?? null,
      lastLoginAt: a.lastLoginAt ?? null,
    }))
  }

  async createStaff({ username, displayName, role = 'coordinator', password }) {
    await this.ensureBootstrapped()
    const cleanUser = normalizeUsername(username)
    if (!/^[a-z0-9.@_+-]{3,64}$/.test(cleanUser)) {
      return { error: 'Username or email must be 3–64 characters.' }
    }
    if (!ALLOWED_STAFF_ROLES.includes(role)) {
      return { error: `Role must be one of: ${ALLOWED_STAFF_ROLES.join(', ')}.` }
    }
    if (typeof password !== 'string' || password.length < 6) {
      return { error: 'Password must be at least 6 characters.' }
    }

    const accounts = await this.store.loadAccounts()
    if (accounts.some((a) => a.username === cleanUser)) {
      return { error: 'That username already exists.' }
    }

    const nextNum = accounts.reduce((max, a) => {
      const m = /^staff-(\d+)$/.exec(a.id)
      return m ? Math.max(max, Number(m[1])) : max
    }, 0) + 1

    const account = {
      id: `staff-${nextNum}`,
      username: cleanUser,
      displayName: (String(displayName ?? '').trim() || cleanUser).slice(0, 64),
      role,
      passwordHash: hashPassword(password),
      isActive: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    }
    accounts.push(account)
    await this.store.saveAccounts(accounts)
    return {
      staff: {
        id: account.id,
        username: account.username,
        displayName: account.displayName,
        role: account.role,
        isActive: true,
        createdAt: account.createdAt,
        lastLoginAt: null,
      },
    }
  }

  async updateStaff(id, patch) {
    await this.ensureBootstrapped()
    const accounts = await this.store.loadAccounts()
    const idx = accounts.findIndex((a) => a.id === id)
    if (idx === -1) return { error: 'Staff account not found.', status: 404 }
    const target = accounts[idx]

    const nextRole = patch.role ?? target.role
    if (!ALLOWED_STAFF_ROLES.includes(nextRole)) {
      return { error: 'Invalid role.', status: 400 }
    }
    const nextActive = patch.isActive !== undefined ? Boolean(patch.isActive) : target.isActive !== false

    const activeSuperAdmins = accounts.filter(
      (a) => a.id !== id && a.role === 'superadmin' && a.isActive !== false
    )
    if ((target.role === 'superadmin' && nextRole !== 'superadmin' || !nextActive) && activeSuperAdmins.length === 0) {
      return { error: 'At least one active superadmin account is required.', status: 409 }
    }

    accounts[idx] = {
      ...target,
      displayName: patch.displayName ? String(patch.displayName).trim().slice(0, 64) : target.displayName,
      role: nextRole,
      isActive: nextActive,
      passwordHash: patch.password && patch.password.length >= 6 ? hashPassword(patch.password) : target.passwordHash,
    }
    await this.store.saveAccounts(accounts)
    return {
      staff: {
        id: accounts[idx].id,
        username: accounts[idx].username,
        displayName: accounts[idx].displayName,
        role: accounts[idx].role,
        isActive: accounts[idx].isActive,
        createdAt: accounts[idx].createdAt ?? null,
        lastLoginAt: accounts[idx].lastLoginAt ?? null,
      },
    }
  }

  async deleteStaff(id, requesterId) {
    if (id === requesterId) {
      return { error: 'You cannot delete your own currently signed-in account.', status: 409 }
    }
    await this.ensureBootstrapped()
    const accounts = await this.store.loadAccounts()
    const target = accounts.find((a) => a.id === id)
    if (!target) return { error: 'Staff account not found.', status: 404 }
    if (
      target.role === 'superadmin' &&
      accounts.filter((a) => a.id !== id && a.role === 'superadmin' && a.isActive !== false).length === 0
    ) {
      return { error: 'At least one active superadmin account must remain.', status: 409 }
    }
    const next = accounts.filter((a) => a.id !== id)
    await this.store.saveAccounts(next)
    return { removed: true }
  }
}

export default {
  STAFF_TOKEN_PREFIX,
  STAFF_COOKIE_NAME,
  ALLOWED_STAFF_ROLES,
  StaffAuthService,
  MemoryStaffStore,
  SupabaseStaffStore,
  hashPassword,
  verifyPassword,
  parseStaffCookie,
  formatStaffCookie,
  formatClearStaffCookie,
}
