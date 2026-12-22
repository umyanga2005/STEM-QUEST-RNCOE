import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useAdminAuth } from '../features/admin-auth/auth/admin-auth-context.js'
import { AdminAuthError } from '../features/admin-auth/auth/admin-auth-controller.js'
import './admin.css'

/**
 * Task 5.9 + v2.0.0 — Administrator & Exhibition Staff Sign-In.
 *
 * Supports:
 *   1. Built-in exhibition role logins (`superadmin`, `coordinator`, `reviewer`)
 *      with first-run Super Admin setup when no staff account exists yet.
 *   2. Supabase Auth sign-in (`#adm-email`, `#adm-password`) when configured.
 *   3. Exact unavailable notice (no form inputs) when `status === 'unavailable'`.
 */

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const { status, error, staffAuth, signIn, staffLogin, staffSetup, resetError } = useAdminAuth()

  const staffAvailable = Boolean(staffAuth?.available)
  const needsSetup = Boolean(staffAuth?.needsSetup)
  const supabaseAvailable = Boolean(staffAuth?.supabaseAvailable)

  const [mode, setMode] = useState(null)
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState(null)

  const from = useMemo(() => location.state?.from?.pathname ?? '/admin', [location.state])

  if (status === 'authenticated') {
    return <Navigate to={from} replace />
  }

  const unavailable = status === 'unavailable'
  const showStaffSetup = !unavailable && staffAvailable && needsSetup
  const activeMode = showStaffSetup
    ? 'setup'
    : staffAvailable
      ? (mode === 'supabase' && supabaseAvailable ? 'supabase' : 'staff')
      : 'supabase'

  async function onSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setFormError(null)
    resetError?.()
    try {
      if (activeMode === 'setup') {
        if (password !== confirmPassword) {
          setFormError('Passwords do not match.')
          setSubmitting(false)
          return
        }
        await staffSetup({ username, displayName, password })
      } else if (activeMode === 'staff') {
        await staffLogin({ username, password })
      } else {
        await signIn({ email, password })
      }
      navigate(from, { replace: true })
    } catch (err) {
      setFormError(err instanceof AdminAuthError ? err.message : 'Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const notice = unavailable
    ? 'Administrator sign-in is not configured for this deployment. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY or enable staff login and restart.'
    : error?.message ?? formError

  return (
    <main className="adm-page">
      <div className="adm-glow" aria-hidden="true" />
      <motion.section
        className="adm-card"
        initial={reduceMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        aria-labelledby="adm-login-title"
      >
        <header className="adm-header">
          <h1 id="adm-login-title">STEM QUEST</h1>
          <p className="adm-tagline">Administrator Console</p>
        </header>

        {!unavailable && staffAvailable && !needsSetup && supabaseAvailable ? (
          <div className="adm-auth-tabs" role="tablist" aria-label="Sign-in method">
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'staff'}
              className={`adm-auth-tab ${activeMode === 'staff' ? 'is-active' : ''}`}
              onClick={() => { setMode('staff'); setFormError(null) }}
            >
              Staff Role Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'supabase'}
              className={`adm-auth-tab ${activeMode === 'supabase' ? 'is-active' : ''}`}
              onClick={() => { setMode('supabase'); setFormError(null) }}
            >
              Supabase Auth
            </button>
          </div>
        ) : null}

        {!unavailable ? (
          <form className="adm-form" onSubmit={onSubmit} noValidate>
            {activeMode === 'setup' ? (
              <>
                <div className="adm-setup-banner">
                  <strong>First-Run Super Admin Setup</strong>
                  <p>Create the primary RNCOE Super Admin account. Afterwards you can add Coordinator and Reviewer staff inside Settings.</p>
                </div>
                <div className="adm-field">
                  <label htmlFor="adm-display-name">Display Name</label>
                  <input
                    id="adm-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Exhibition Lead"
                    disabled={submitting}
                    required
                  />
                </div>
                <div className="adm-field">
                  <label htmlFor="adm-username">Username or Email</label>
                  <input
                    id="adm-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. superadmin or admin@rncoe.lk"
                    disabled={submitting}
                    required
                  />
                </div>
                <div className="adm-field">
                  <label htmlFor="adm-password">Password (min 8 chars)</label>
                  <input
                    id="adm-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
                <div className="adm-field">
                  <label htmlFor="adm-confirm-password">Confirm Password</label>
                  <input
                    id="adm-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
              </>
            ) : activeMode === 'staff' ? (
              <>
                <div className="adm-field">
                  <label htmlFor="adm-username">Staff Username or Email</label>
                  <input
                    id="adm-username"
                    type="text"
                    name="username"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="username or email"
                    disabled={submitting}
                    required
                  />
                </div>
                <div className="adm-field">
                  <label htmlFor="adm-password">Password</label>
                  <input
                    id="adm-password"
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
              </>
            ) : (
              <>
                <div className="adm-field">
                  <label htmlFor="adm-email">Email</label>
                  <input
                    id="adm-email"
                    type="email"
                    name="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
                <div className="adm-field">
                  <label htmlFor="adm-password">Password</label>
                  <input
                    id="adm-password"
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
              </>
            )}

            <div className="adm-status" aria-live="polite" role="status">
              {notice ? <p className="adm-error">{notice}</p> : null}
              {submitting ? <p className="adm-notice">Signing in…</p> : null}
            </div>

            <button type="submit" className="adm-submit" disabled={submitting || status === 'loading'}>
              {submitting
                ? 'Signing in…'
                : activeMode === 'setup'
                  ? 'Create Super Admin'
                  : 'Sign in'}
            </button>
            <p className="adm-footnote">Authorized administrators only.</p>
          </form>
        ) : null}

        {unavailable ? <p className="adm-notice">{notice}</p> : null}
        <span className="adm-badge" role="status">
          {staffAvailable
            ? supabaseAvailable
              ? 'RNCOE Staff + Supabase Auth'
              : 'RNCOE Role Auth'
            : 'Supabase Auth'}
        </span>
      </motion.section>
    </main>
  )
}