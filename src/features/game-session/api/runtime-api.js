/**
 * Shared Runtime API Bootstrapper (v2.0.0).
 *
 * Used by Vite dev server, Vite preview server, and standalone `server.js`.
 * Resolves `.env` / `.env.local` without overriding injected container Secrets,
 * probes Supabase with a generous cold-start timeout (7s), and caches the active
 * stack while allowing cooldown-gated or explicit reconnection if Supabase
 * initially timed out or keys were updated.
 */

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import {
  getSupabaseClientStatus,
  getSupabaseServerClient,
  resetSupabaseServerClient,
} from '../repositories/supabase-client.js'

const PROBE_TIMEOUT_MS = 7000
const RETRY_COOLDOWN_MS = 15_000

function parseDotEnvFile(filePath) {
  if (!existsSync(filePath)) return {}
  const out = {}
  const raw = readFileSync(filePath, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).trim()
    let val = trimmed.slice(eqIdx + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (key) out[key] = val
  }
  return out
}

export function loadLocalEnvIntoProcess(cwd = process.cwd(), mode = process.env.NODE_ENV || 'development') {
  const candidates = ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`]
  for (const file of candidates) {
    const parsed = parseDotEnvFile(path.join(cwd, file))
    for (const [k, v] of Object.entries(parsed)) {
      if (process.env[k] === undefined || process.env[k] === '') {
        process.env[k] = v
      }
    }
  }
  if (!process.env.SUPABASE_URL && process.env.VITE_SUPABASE_URL) {
    process.env.SUPABASE_URL = process.env.VITE_SUPABASE_URL
  }
}

export function createRuntimeApiManager({ cwd = process.cwd(), mode = 'development' } = {}) {
  let state = {
    mode: 'demo',
    app: null,
    lastAttemptAt: 0,
    lastConnectedAt: null,
    lastError: null,
    latencyMs: null,
    inFlight: null,
  }

  const runtimeInfo = {
    getStatus: () => ({
      mode: state.mode,
      lastAttemptAt: state.lastAttemptAt ? new Date(state.lastAttemptAt).toISOString() : null,
      lastConnectedAt: state.lastConnectedAt ? new Date(state.lastConnectedAt).toISOString() : null,
      lastError: state.lastError,
      latencyMs: state.latencyMs,
      env: getSupabaseClientStatus(process.env),
    }),
    reconnect: () => resolve({ force: true }),
  }

  async function buildStack() {
    loadLocalEnvIntoProcess(cwd, mode)
    const status = getSupabaseClientStatus(process.env)
    const hasServerCreds = Boolean((status.hasSupabaseUrl || status.hasViteSupabaseUrl) && status.hasServiceRoleKey)
    const started = Date.now()
    state.lastAttemptAt = started

    if (hasServerCreds) {
      try {
        resetSupabaseServerClient()
        const client = await getSupabaseServerClient()
        const probe = await Promise.race([
          client.from('streams').select('id').limit(1),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase connection probe timed out (7s)')), PROBE_TIMEOUT_MS)),
        ])
        if (probe?.error) {
          throw new Error(probe.error.message || 'Supabase probe failed')
        }
        const { createProductionApi } = await import('./production-server.js')
        const created = await createProductionApi({ client, runtimeInfo })
        state.mode = 'supabase'
        state.app = created.app
        state.lastConnectedAt = Date.now()
        state.lastError = null
        state.latencyMs = Date.now() - started
        console.log(`[STEM QUEST] Connected API to Supabase production database (${state.latencyMs}ms).`)
        return state
      } catch (err) {
        const message = err?.message || String(err)
        state.lastError = message
        state.latencyMs = Date.now() - started
        console.warn(`[STEM QUEST] Supabase connection failed (${message}); using Hybrid Demo fallback.`)
      }
    } else {
      state.lastError = !status.hasServiceRoleKey
        ? 'Missing SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in server environment.'
        : 'Missing SUPABASE_URL / VITE_SUPABASE_URL in server environment.'
      console.log('[STEM QUEST] No server Supabase credentials detected; running Hybrid Demo mode.')
    }

    const { createDemoApi } = await import('./dev-server.js')
    const created = createDemoApi({ runtimeInfo })
    state.mode = 'demo'
    state.app = created.app
    return state
  }

  async function resolve({ force = false } = {}) {
    loadLocalEnvIntoProcess(cwd, mode)
    const status = getSupabaseClientStatus(process.env)
    const hasServerCreds = Boolean((status.hasSupabaseUrl || status.hasViteSupabaseUrl) && status.hasServiceRoleKey)

    const shouldRetryDemo =
      state.app &&
      state.mode === 'demo' &&
      hasServerCreds &&
      Date.now() - state.lastAttemptAt >= RETRY_COOLDOWN_MS

    if (state.app && !force && !shouldRetryDemo) {
      return state
    }

    if (!state.inFlight) {
      state.inFlight = buildStack().finally(() => {
        state.inFlight = null
      })
    }
    return state.inFlight
  }

  return {
    resolve,
    runtimeInfo,
  }
}

export default {
  loadLocalEnvIntoProcess,
  createRuntimeApiManager,
}
