/**
 * Admin auth — session controller (Task 5.9 + v2.0.0 Built-In Role Logins).
 *
 * Manages both Supabase Auth sessions (Bearer token in sessionStorage) AND
 * server-issued built-in exhibition role logins (HttpOnly cookie).
 * Identity and role always come from `/api/admin/me`.
 */

import { AdminApiError } from '../api/client.js'

export const ADMIN_AUTH_STATUS = Object.freeze({
  LOADING: 'loading',
  UNAVAILABLE: 'unavailable',
  UNAUTHENTICATED: 'unauthenticated',
  AUTHENTICATED: 'authenticated',
})

export class AdminAuthError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'AdminAuthError'
    this.code = code
  }
}

export class AdminAuthUnavailableError extends AdminAuthError {
  constructor() {
    super('ADMIN_AUTH_UNAVAILABLE', 'Administrator sign-in is not configured on this deployment.')
  }
}

export class AdminAuthInvalidCredentialsError extends AdminAuthError {
  constructor(message = 'The credentials you entered are incorrect.') {
    super('ADMIN_AUTH_INVALID_CREDENTIALS', message)
  }
}

export class AdminAuthForbiddenError extends AdminAuthError {
  constructor() {
    super('ADMIN_AUTH_FORBIDDEN', 'This account is not an administrator.')
  }
}

export class AdminAuthNetworkError extends AdminAuthError {
  constructor() {
    super('ADMIN_AUTH_NETWORK', "We couldn't reach the server. Please try again.")
  }
}

const DEFAULT_STAFF_AUTH = Object.freeze({
  available: false,
  needsSetup: false,
  supabaseAvailable: false,
  roles: [],
})

function frozen(value) {
  return Object.freeze({
    status: value.status,
    admin: value.admin ? { ...value.admin } : null,
    error: value.error ? { ...value.error } : null,
    staffAuth: value.staffAuth ? { ...value.staffAuth } : DEFAULT_STAFF_AUTH,
  })
}

export function createAdminAuthController({ authClientFactory, adminApiClient, storage }) {
  let state = {
    status: ADMIN_AUTH_STATUS.LOADING,
    admin: null,
    error: null,
    staffAuth: DEFAULT_STAFF_AUTH,
  }
  let authClient = null
  const listeners = new Set()

  function set(next) {
    state = { ...state, ...next }
    for (const listener of listeners) listener()
  }

  function ensureClient() {
    if (authClient) return authClient
    try {
      authClient = authClientFactory()
      return authClient
    } catch {
      if (!state.staffAuth?.available) {
        set({ status: ADMIN_AUTH_STATUS.UNAVAILABLE, admin: null, error: null })
      }
      throw new AdminAuthUnavailableError()
    }
  }

  function tryClient() {
    try {
      return ensureClient()
    } catch {
      return null
    }
  }

  async function restore() {
    let staffStatus = null
    if (typeof adminApiClient?.getAuthStatus === 'function') {
      try {
        staffStatus = await adminApiClient.getAuthStatus()
      } catch {
        staffStatus = null
      }
    }

    let hasClient = true
    try {
      authClient = authClient ?? authClientFactory()
    } catch {
      hasClient = false
    }

    const nextStaffAuth = staffStatus
      ? {
          available: Boolean(staffStatus.available),
          needsSetup: Boolean(staffStatus.needsSetup),
          supabaseAvailable: Boolean(staffStatus.supabaseAvailable ?? hasClient),
          roles: Array.isArray(staffStatus.roles) ? staffStatus.roles : [],
        }
      : { ...DEFAULT_STAFF_AUTH, supabaseAvailable: hasClient }

    const token = storage.read()

    if (nextStaffAuth.available) {
      if (!token && staffStatus && staffStatus.hasSession === false) {
        set({
          status: ADMIN_AUTH_STATUS.UNAUTHENTICATED,
          admin: null,
          error: null,
          staffAuth: nextStaffAuth,
        })
        return
      }
      // Built-in staff login can restore directly via HttpOnly cookie even when localStorage has no token.
      try {
        const { admin } = await adminApiClient.getMe(token)
        set({
          status: ADMIN_AUTH_STATUS.AUTHENTICATED,
          admin,
          error: null,
          staffAuth: nextStaffAuth,
        })
        return
      } catch (err) {
        if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
          storage.clear()
          set({
            status: ADMIN_AUTH_STATUS.UNAUTHENTICATED,
            admin: null,
            error: null,
            staffAuth: nextStaffAuth,
          })
          return
        }
        set({
          status: ADMIN_AUTH_STATUS.UNAUTHENTICATED,
          admin: null,
          error: token ? { code: 'ADMIN_NETWORK', message: 'We could not verify your session. Please try again.' } : null,
          staffAuth: nextStaffAuth,
        })
        return
      }
    }

    // Legacy / Supabase-only flow (and unit tests without getAuthStatus)
    if (!token) {
      set({
        status: hasClient ? ADMIN_AUTH_STATUS.UNAUTHENTICATED : ADMIN_AUTH_STATUS.UNAVAILABLE,
        admin: null,
        error: null,
        staffAuth: nextStaffAuth,
      })
      return
    }
    try {
      const { admin } = await adminApiClient.getMe(token)
      set({ status: ADMIN_AUTH_STATUS.AUTHENTICATED, admin, error: null, staffAuth: nextStaffAuth })
    } catch (err) {
      if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
        storage.clear()
        set({ status: ADMIN_AUTH_STATUS.UNAUTHENTICATED, admin: null, error: null, staffAuth: nextStaffAuth })
      } else {
        set({
          status: ADMIN_AUTH_STATUS.UNAUTHENTICATED,
          admin: null,
          error: { code: 'ADMIN_NETWORK', message: 'We could not verify your session. Please try again.' },
          staffAuth: nextStaffAuth,
        })
      }
    }
  }

  async function signIn({ email, password }) {
    let client = null
    try {
      client = ensureClient()
    } catch (err) {
      if (!(err instanceof AdminAuthUnavailableError)) throw err
      throw err
    }

    set({ status: ADMIN_AUTH_STATUS.UNAUTHENTICATED, error: null })

    let session = null
    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password })
      if (error) throw new AdminAuthInvalidCredentialsError('The email or password you entered is incorrect.')
      session = data?.session
    } catch (err) {
      if (err instanceof AdminAuthError) throw err
      throw new AdminAuthNetworkError()
    }

    if (!session?.access_token) {
      throw new AdminAuthInvalidCredentialsError('The email or password you entered is incorrect.')
    }

    try {
      const { admin } = await adminApiClient.getMe(session.access_token)
      storage.write(session.access_token)
      set({ status: ADMIN_AUTH_STATUS.AUTHENTICATED, admin, error: null })
      return admin
    } catch (err) {
      try {
        await client?.auth?.signOut()
      } catch {
        /* best-effort cleanup of the just-created Supabase session */
      }
      if (err instanceof AdminApiError && err.status === 403) throw new AdminAuthForbiddenError()
      if (err instanceof AdminApiError && err.status === 401) throw new AdminAuthInvalidCredentialsError()
      throw new AdminAuthNetworkError()
    }
  }

  async function staffLogin({ username, password }) {
    if (typeof adminApiClient?.staffLogin !== 'function') {
      throw new AdminAuthUnavailableError()
    }
    set({ status: ADMIN_AUTH_STATUS.UNAUTHENTICATED, error: null })
    try {
      const { admin, token } = await adminApiClient.staffLogin({ username, password })
      if (token) storage.write(token)
      else storage.clear()
      set({
        status: ADMIN_AUTH_STATUS.AUTHENTICATED,
        admin,
        error: null,
        staffAuth: { ...state.staffAuth, needsSetup: false },
      })
      return admin
    } catch (err) {
      if (err instanceof AdminApiError) {
        if (err.status === 401) throw new AdminAuthInvalidCredentialsError(err.message)
        if (err.status === 403) throw new AdminAuthForbiddenError()
        throw new AdminAuthError(err.code ?? 'ADMIN_AUTH_STAFF_FAILED', err.message)
      }
      throw new AdminAuthNetworkError()
    }
  }

  async function staffSetup({ username, displayName, password }) {
    if (typeof adminApiClient?.staffSetup !== 'function') {
      throw new AdminAuthUnavailableError()
    }
    set({ status: ADMIN_AUTH_STATUS.UNAUTHENTICATED, error: null })
    try {
      const { admin, token } = await adminApiClient.staffSetup({ username, displayName, password })
      if (token) storage.write(token)
      else storage.clear()
      set({
        status: ADMIN_AUTH_STATUS.AUTHENTICATED,
        admin,
        error: null,
        staffAuth: { ...state.staffAuth, available: true, needsSetup: false },
      })
      return admin
    } catch (err) {
      if (err instanceof AdminApiError) {
        throw new AdminAuthError(err.code ?? 'ADMIN_AUTH_SETUP_FAILED', err.message)
      }
      throw new AdminAuthNetworkError()
    }
  }

  async function signOut() {
    storage.clear()
    if (typeof adminApiClient?.staffLogout === 'function') {
      try {
        await adminApiClient.staffLogout()
      } catch {
        /* ignore */
      }
    }
    const client = tryClient()
    if (client) {
      try {
        await client.auth.signOut()
      } catch {
        /* ignore */
      }
    }
    authClient = null
    set({ status: ADMIN_AUTH_STATUS.UNAUTHENTICATED, admin: null, error: null })
  }

  function resetError() {
    set({ error: null })
  }

  return Object.freeze({
    getSnapshot: () => frozen(state),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    restore,
    signIn,
    staffLogin,
    staffSetup,
    signOut,
    resetError,
  })
}

export default {
  createAdminAuthController,
  ADMIN_AUTH_STATUS,
}