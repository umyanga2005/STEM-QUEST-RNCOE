import { useEffect, useState } from 'react'
import { useAdminAuth } from '../features/admin-auth/auth/admin-auth-context.js'
import {
  useAdminDiagnostics,
  useAdminSettings,
  useCreateStaff,
  useDeleteStaff,
  useRefreshAdminDiagnostics,
  useStaffList,
  useUpdateAdminSettings,
  useUpdateStaff,
} from '../features/admin/queries/settings-queries.js'
import './admin.css'

export default function AdminSettingsPage() {
  const { admin } = useAdminAuth()
  const isSuperAdmin = admin?.role === 'superadmin' || admin?.role === 'super_admin'
  const canEdit = admin?.role !== 'reviewer'

  const { data, isLoading, isError, error, refetch } = useAdminSettings()
  const updateSettings = useUpdateAdminSettings()
  const {
    data: diag,
    isLoading: loadingDiag,
    isError: diagIsError,
    error: diagError,
  } = useAdminDiagnostics()
  const refreshDiag = useRefreshAdminDiagnostics()
  const { data: staffData, isLoading: loadingStaff } = useStaffList()
  const createStaff = useCreateStaff()
  const updateStaff = useUpdateStaff()
  const deleteStaff = useDeleteStaff()

  const [form, setForm] = useState({
    'session.questions_per_session': 3,
    'scoring.hint_deduction': 5,
    'scoring.attempt_deduction': 10,
    'scoring.pass_threshold': 150,
    'auth.session_ttl_seconds': 3600,
    'exhibition.kiosk_mode': true,
    'exhibition.allow_registration': true,
  })
  const [saveMessage, setSaveMessage] = useState(null)

  const [newStaff, setNewStaff] = useState({
    username: '',
    displayName: '',
    role: 'coordinator',
    password: '',
  })
  const [staffMessage, setStaffMessage] = useState(null)

  useEffect(() => {
    if (data?.settings) {
      setForm((prev) => ({ ...prev, ...data.settings }))
    }
  }, [data])

  async function handleSaveSettings(e) {
    e.preventDefault()
    setSaveMessage(null)
    try {
      await updateSettings.mutateAsync(form)
      setSaveMessage({ type: 'ok', text: 'Exhibition gameplay settings updated.' })
    } catch (err) {
      setSaveMessage({ type: 'error', text: err?.message ?? 'Could not save settings.' })
    }
  }

  async function handleCreateStaff(e) {
    e.preventDefault()
    setStaffMessage(null)
    try {
      await createStaff.mutateAsync(newStaff)
      setNewStaff({ username: '', displayName: '', role: 'coordinator', password: '' })
      setStaffMessage({ type: 'ok', text: 'Staff role account created.' })
    } catch (err) {
      setStaffMessage({ type: 'error', text: err?.message ?? 'Could not create staff account.' })
    }
  }

  const runtime = data?.runtime
  const staffList = staffData?.staff ?? []

  return (
    <section className="adm-panel aq-page">
      <div className="aq-page__top">
        <div>
          <h3>System Settings &amp; Role Management</h3>
          <p className="adm-subtitle">
            Configure live RNCOE exhibition rules, monitor backend connectivity, and manage built-in staff logins.
          </p>
        </div>
        <button type="button" className="aq-btn aq-btn--ghost" onClick={() => refetch()}>
          ↺ Refresh
        </button>
      </div>

      {isError ? (
        <div className="aq-error" role="alert">
          <span>{error?.message ?? 'Failed to load settings.'}</span>
          <button type="button" className="aq-btn aq-btn--ghost" onClick={() => refetch()}>Retry</button>
        </div>
      ) : null}

      <div className="adm-grid-2">
        <form className="adm-section-box" onSubmit={handleSaveSettings}>
          <h4>Gameplay &amp; Exhibition Parameters</h4>
          {isLoading ? <p className="adm-subtitle">Loading parameters…</p> : null}

          <div className="adm-grid-2">
            <label className="aq-field">
              <span className="aq-field__label">Questions / Session (1–5)</span>
              <input
                type="number"
                min={1}
                max={5}
                disabled={!canEdit}
                value={form['session.questions_per_session']}
                onChange={(e) => setForm({ ...form, 'session.questions_per_session': Number(e.target.value) })}
              />
            </label>
            <label className="aq-field">
              <span className="aq-field__label">Pass Threshold (/300)</span>
              <input
                type="number"
                min={50}
                max={300}
                step={10}
                disabled={!canEdit}
                value={form['scoring.pass_threshold']}
                onChange={(e) => setForm({ ...form, 'scoring.pass_threshold': Number(e.target.value) })}
              />
            </label>
            <label className="aq-field">
              <span className="aq-field__label">Hint Deduction (pts)</span>
              <input
                type="number"
                min={0}
                max={50}
                disabled={!canEdit}
                value={form['scoring.hint_deduction']}
                onChange={(e) => setForm({ ...form, 'scoring.hint_deduction': Number(e.target.value) })}
              />
            </label>
            <label className="aq-field">
              <span className="aq-field__label">Wrong Attempt Penalty (pts)</span>
              <input
                type="number"
                min={0}
                max={50}
                disabled={!canEdit}
                value={form['scoring.attempt_deduction']}
                onChange={(e) => setForm({ ...form, 'scoring.attempt_deduction': Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="aq-toggles">
            <label className="aq-toggle">
              <input
                type="checkbox"
                checked={Boolean(form['exhibition.kiosk_mode'])}
                disabled={!canEdit}
                onChange={(e) => setForm({ ...form, 'exhibition.kiosk_mode': e.target.checked })}
              />
              <span>Exhibition Kiosk Mode</span>
            </label>
            <label className="aq-toggle">
              <input
                type="checkbox"
                checked={Boolean(form['exhibition.allow_registration'])}
                disabled={!canEdit}
                onChange={(e) => setForm({ ...form, 'exhibition.allow_registration': e.target.checked })}
              />
              <span>Allow Student Registration</span>
            </label>
          </div>

          {saveMessage ? (
            <p className={`aq-note ${saveMessage.type === 'error' ? 'aq-note--error' : 'aq-note--ok'}`}>
              {saveMessage.text}
            </p>
          ) : null}

          {canEdit ? (
            <button type="submit" className="aq-btn aq-btn--primary" disabled={updateSettings.isPending} style={{ alignSelf: 'flex-start' }}>
              {updateSettings.isPending ? 'Saving…' : 'Save Settings'}
            </button>
          ) : (
            <p className="adm-subtitle" style={{ margin: 0 }}>Reviewer accounts have read-only settings access.</p>
          )}
        </form>

        <div className="adm-section-box">
          <h4>Deployment &amp; Quota Status</h4>
          <dl className="adm-dl">
            <dt>Backend Mode</dt>
            <dd>
              <span className={`aq-status ${(diag?.connection?.mode ?? runtime?.mode) === 'supabase' ? 'aq-status--published' : 'aq-status--pending'}`}>
                {(diag?.connection?.mode ?? runtime?.mode) === 'supabase' ? 'Supabase + Service Role' : 'Hybrid In-Memory Demo'}
              </span>
            </dd>
            <dt>Version</dt>
            <dd>STEM QUEST v2.0.0 (RNCOE)</dd>
            <dt>Free-Plan Guard</dt>
            <dd>{runtime?.freePlanGuardrails ? 'Active (0 background polls, 15s cache)' : 'Standard'}</dd>
            <dt>Activity Engine</dt>
            <dd>12 Active Formats (incl. Diagram &amp; Balance)</dd>
            <dt>Session TTL</dt>
            <dd style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round((Number(form['auth.session_ttl_seconds']) || 3600) / 60)} min</dd>
          </dl>
        </div>
      </div>

      <div className="adm-section-box">
        <div className="adm-diag-head">
          <div>
            <h4>Supabase Connection &amp; Question Pool Diagnostics</h4>
            <p className="adm-subtitle" style={{ margin: '0.2rem 0 0' }}>
              On-demand health check (15s cached, zero background polling) for server keys, migrations, and published questions.
            </p>
          </div>
          <button
            type="button"
            className="aq-btn aq-btn--primary"
            disabled={refreshDiag.isPending}
            onClick={() => refreshDiag.mutate()}
          >
            {refreshDiag.isPending ? 'Checking…' : 'Run Connection Check'}
          </button>
        </div>

        {diagIsError ? (
          <p className="aq-note aq-note--error" role="alert">
            {diagError?.message ?? 'Could not load Supabase diagnostics.'}
          </p>
        ) : null}

        {loadingDiag && !diag ? (
          <p className="adm-subtitle">Checking Supabase connection and question pool…</p>
        ) : null}

        {diag ? (
          <>
            <div className="adm-diag-meta">
              <div>
                <span className="adm-diag-label">Active Backend</span>
                <strong className={diag.connection?.mode === 'supabase' ? 'aq-note--ok' : 'aq-note--warn'}>
                  {diag.connection?.mode === 'supabase' ? 'Connected (Supabase)' : 'Fallback (Hybrid Demo)'}
                </strong>
              </div>
              <div>
                <span className="adm-diag-label">Probe Latency</span>
                <strong className="adm-num">
                  {diag.connection?.latencyMs != null ? `${diag.connection.latencyMs} ms` : '—'}
                </strong>
              </div>
              <div>
                <span className="adm-diag-label">Published Questions</span>
                <strong className="adm-num">{diag.questionPool?.totalPublished ?? 0}</strong>
              </div>
              <div>
                <span className="adm-diag-label">Drafts / Archived</span>
                <strong className="adm-num">
                  {diag.questionPool?.totalDraft ?? 0} / {diag.questionPool?.totalArchived ?? 0}
                </strong>
              </div>
            </div>

            {diag.connection?.lastError ? (
              <p className="aq-note aq-note--error" style={{ margin: 0 }}>
                Last connection error: {diag.connection.lastError}
              </p>
            ) : null}

            <div className="adm-grid-2">
              <div>
                <h5 className="adm-diag-subhead">Environment Keys (Presence Only)</h5>
                <ul className="adm-diag-list">
                  {[
                    ['SUPABASE_URL', diag.env?.hasSupabaseUrl],
                    ['SUPABASE_SERVICE_ROLE_KEY', diag.env?.hasServiceRoleKey],
                    ['VITE_SUPABASE_URL', diag.env?.hasViteSupabaseUrl],
                    ['VITE_SUPABASE_ANON_KEY', diag.env?.hasAnonKey],
                  ].map(([label, ok]) => (
                    <li key={label}>
                      <span>{label}</span>
                      <span className={`aq-status ${ok ? 'aq-status--published' : 'aq-status--archived'}`}>
                        {ok ? 'Configured' : 'Missing'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h5 className="adm-diag-subhead">Database Schema &amp; Migrations</h5>
                <ul className="adm-diag-list">
                  {[
                    ['Streams & Levels (0001–0002)', diag.schema?.streams && diag.schema?.levels],
                    ['Activity Types Catalogue', diag.schema?.activityTypes],
                    ['Find-Word Active (0013)', diag.schema?.findWordActive],
                    ['Diagram & Equation (0014)', diag.schema?.diagramAndEquationActive],
                    ['Student Quiz Profile (0013)', diag.schema?.quizProfileColumn],
                    ['Questions Meta Column (0004)', diag.schema?.questionsMetaColumn],
                    ['Game Settings Table (0001)', diag.schema?.gameSettings],
                  ].map(([label, ok]) => (
                    <li key={label}>
                      <span>{label}</span>
                      <span className={`aq-status ${ok ? 'aq-status--published' : 'aq-status--rejected'}`}>
                        {ok ? 'Ready' : 'Needs SQL'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {Array.isArray(diag.questionPool?.streams) && diag.questionPool.streams.length > 0 ? (
              <div className="adm-table-wrap">
                <table className="adm-table adm-table--compact">
                  <thead>
                    <tr>
                      <th>Stream</th>
                      <th>L1</th>
                      <th>L2</th>
                      <th>L3</th>
                      <th>L4</th>
                      <th>L5</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diag.questionPool.streams.map((s) => (
                      <tr key={s.id}>
                        <td className="adm-td--bold">{s.name}</td>
                        {[1, 2, 3, 4, 5].map((num) => {
                          const cell = s.levels?.find((l) => l.number === num)
                          const cnt = cell?.count ?? 0
                          return (
                            <td key={num} className={`adm-num ${cnt === 0 ? 'aq-note--error' : cnt < 3 ? 'aq-note--warn' : ''}`}>
                              {cnt}
                            </td>
                          )
                        })}
                        <td className="adm-num adm-td--bold">{s.publishedTotal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {Array.isArray(diag.recommendations) && diag.recommendations.length > 0 ? (
              <ul className="adm-diag-notes">
                {diag.recommendations.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </div>

      {isSuperAdmin ? (
        <div className="adm-section-box">
          <h4>Exhibition Staff Role Accounts</h4>
          <p className="adm-subtitle" style={{ margin: 0 }}>
            <strong>superadmin</strong>: full control · <strong>coordinator</strong>: manage students, accommodations &amp; questions · <strong>reviewer</strong>: read-only &amp; review queue.
          </p>

          <form className="adm-grid-4" onSubmit={handleCreateStaff}>
            <label className="aq-field">
              <span className="aq-field__label">Username</span>
              <input
                type="text"
                required
                placeholder="e.g. booth_lead"
                value={newStaff.username}
                onChange={(e) => setNewStaff({ ...newStaff, username: e.target.value })}
              />
            </label>
            <label className="aq-field">
              <span className="aq-field__label">Display Name</span>
              <input
                type="text"
                required
                placeholder="e.g. Booth Coordinator"
                value={newStaff.displayName}
                onChange={(e) => setNewStaff({ ...newStaff, displayName: e.target.value })}
              />
            </label>
            <label className="aq-field">
              <span className="aq-field__label">Role</span>
              <select
                value={newStaff.role}
                onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
              >
                <option value="coordinator">coordinator</option>
                <option value="reviewer">reviewer</option>
                <option value="superadmin">superadmin</option>
              </select>
            </label>
            <label className="aq-field">
              <span className="aq-field__label">Password (min 8 chars)</span>
              <div className="adm-inline-form" style={{ flexWrap: 'nowrap' }}>
                <input
                  type="password"
                  required
                  value={newStaff.password}
                  onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                />
                <button type="submit" className="aq-btn aq-btn--primary" disabled={createStaff.isPending}>
                  {createStaff.isPending ? 'Adding…' : 'Add'}
                </button>
              </div>
            </label>
          </form>

          {staffMessage ? (
            <p className={`aq-note ${staffMessage.type === 'error' ? 'aq-note--error' : 'aq-note--ok'}`}>
              {staffMessage.text}
            </p>
          ) : null}

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Display Name</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Source</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingStaff ? (
                  <tr><td colSpan={6} className="adm-subtitle">Loading staff accounts…</td></tr>
                ) : null}
                {!loadingStaff && staffList.map((member) => (
                  <tr key={member.id}>
                    <td className="adm-td--bold">{member.username}</td>
                    <td>{member.displayName}</td>
                    <td>
                      <select
                        className="aq-select"
                        disabled={member.source === 'env' || updateStaff.isPending}
                        value={member.role}
                        onChange={(e) => updateStaff.mutate({ id: member.id, role: e.target.value })}
                      >
                        <option value="superadmin">superadmin</option>
                        <option value="coordinator">coordinator</option>
                        <option value="reviewer">reviewer</option>
                      </select>
                    </td>
                    <td>
                      <span className={`aq-status ${member.isActive ? 'aq-status--published' : 'aq-status--archived'}`}>
                        {member.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>{member.source === 'env' ? 'Env Bootstrap' : 'Database'}</td>
                    <td>
                      {member.source === 'env' ? (
                        <span className="adm-subtitle" style={{ fontSize: '0.78rem' }}>Managed via .env</span>
                      ) : (
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="aq-btn aq-btn--small"
                            onClick={() => updateStaff.mutate({ id: member.id, isActive: !member.isActive })}
                          >
                            {member.isActive ? 'Disable' : 'Enable'}
                          </button>
                          {member.id !== admin?.id ? (
                            <button
                              type="button"
                              className="aq-btn aq-btn--small aq-btn--danger"
                              onClick={() => deleteStaff.mutate(member.id)}
                            >
                              Remove
                            </button>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  )
}
