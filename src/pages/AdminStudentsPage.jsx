import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { useAdminAuth } from '../features/admin-auth/auth/admin-auth-context.js'
import {
  useAbandonStudentSession,
  useAdminStudentDetail,
  useAdminStudentList,
  useGrantSpecialAccess,
  useResetStudentQuizData,
  useRevokeSpecialAccess,
  useUpdateStudentQuizProfile,
} from '../features/admin-students/queries/queries.js'
import {
  ALL_ACTIVITY_TYPE_SLUGS,
  QUIZ_PROFILE_PRESETS,
  defaultQuizProfile,
} from '../features/student/quiz-profile.js'
import './admin.css'

const ACTIVITY_LABELS = Object.freeze({
  'drag-drop': 'Drag & Drop',
  matching: 'Matching',
  ordering: 'Ordering',
  sorting: 'Sorting',
  'fill-complete': 'Fill & Complete',
  pattern: 'Pattern',
  memory: 'Memory Pairs',
  'scenario-challenge': 'Scenario',
  'number-logic': 'Number Logic',
  'find-word': 'Word Finder',
  'diagram-label': 'Diagram Label',
  'equation-balance': 'Equation Balance',
})

function useCopyCode() {
  const [copiedCode, setCopiedCode] = useState(null)
  const copy = (code) => {
    navigator.clipboard?.writeText?.(code).catch(() => {})
    setCopiedCode(code)
    setTimeout(() => setCopiedCode(null), 2000)
  }
  return { copiedCode, copy }
}

function summarizeAccommodations(qp) {
  if (!qp) return []
  const badges = []
  const totalTypes = ALL_ACTIVITY_TYPE_SLUGS.length
  const allowedCount = Array.isArray(qp.allowedActivityTypes) ? qp.allowedActivityTypes.length : totalTypes
  if (allowedCount > 0 && allowedCount < totalTypes) {
    badges.push(`${allowedCount}/${totalTypes} types`)
  }
  if (qp.untimed) {
    badges.push('Untimed')
  } else if (qp.extraTimeSeconds > 0) {
    badges.push(`+${qp.extraTimeSeconds}s`)
  }
  if (qp.extraHearts > 0) badges.push(`+${qp.extraHearts}♥`)
  if (qp.difficultyOverride) badges.push(`Diff ${qp.difficultyOverride}`)
  if (qp.gradeOverride) badges.push(`Gr ${qp.gradeOverride}`)
  return badges
}

function SkeletonRow() {
  return (
    <tr aria-hidden="true">
      {[150, 90, 65, 110, 75, 120, 95].map((w, i) => (
        <td key={i}>
          <span className="adm-skeleton" style={{ display: 'inline-block', width: w, height: 14, borderRadius: 6 }} />
        </td>
      ))}
    </tr>
  )
}

function StudentManageDrawer({ studentId, onClose, canEdit }) {
  const reduceMotion = useReducedMotion()
  const { data, isLoading, isError, error, refetch } = useAdminStudentDetail(studentId)
  const updateProfile = useUpdateStudentQuizProfile(studentId)
  const grantAccess = useGrantSpecialAccess(studentId)
  const revokeAccess = useRevokeSpecialAccess(studentId)
  const abandonSession = useAbandonStudentSession(studentId)
  const resetQuiz = useResetStudentQuizData(studentId)

  const [profile, setProfile] = useState(defaultQuizProfile())
  const [selectedStreamId, setSelectedStreamId] = useState('')
  const [selectedLevelId, setSelectedLevelId] = useState('')
  const [grantReason, setGrantReason] = useState('Exhibition coordinator grant')
  const [confirmReset, setConfirmReset] = useState(null)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    if (data?.quizProfile) {
      setProfile(data.quizProfile)
    }
    if (data?.streams?.length && !selectedStreamId) {
      setSelectedStreamId(String(data.streams[0].id))
    }
  }, [data, selectedStreamId])

  const streams = data?.streams ?? []
  const activeStream = streams.find((s) => String(s.id) === String(selectedStreamId)) ?? streams[0]

  function applyPreset(presetKey) {
    const preset = QUIZ_PROFILE_PRESETS[presetKey]
    if (!preset) return
    setProfile({
      ...defaultQuizProfile(),
      ...preset.profile,
      notes: profile.notes,
    })
  }

  function toggleActivityType(slug) {
    const current = Array.isArray(profile.allowedActivityTypes) ? profile.allowedActivityTypes : ALL_ACTIVITY_TYPE_SLUGS
    const exists = current.includes(slug)
    const next = exists ? current.filter((item) => item !== slug) : [...current, slug]
    if (next.length === 0) return // keep at least 1 selected
    setProfile({ ...profile, allowedActivityTypes: next })
  }

  async function handleSaveProfile(e) {
    e.preventDefault()
    setFeedback(null)
    try {
      await updateProfile.mutateAsync(profile)
      setFeedback({ type: 'ok', message: 'Student quiz profile & accommodations saved.' })
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message ?? 'Could not save quiz profile.' })
    }
  }

  async function handleGrantAccess(e) {
    e.preventDefault()
    if (!selectedStreamId) return
    setFeedback(null)
    try {
      await grantAccess.mutateAsync({
        streamId: Number(selectedStreamId),
        levelId: selectedLevelId ? Number(selectedLevelId) : null,
        reason: grantReason,
      })
      setFeedback({ type: 'ok', message: 'Level unlock granted for student.' })
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message ?? 'Could not grant unlock.' })
    }
  }

  async function handleReset(scope) {
    setFeedback(null)
    try {
      await resetQuiz.mutateAsync({ scope })
      setConfirmReset(null)
      setFeedback({
        type: 'ok',
        message: scope === 'sessions' ? 'Quiz sessions cleared.' : 'All quiz sessions and progression reset.',
      })
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message ?? 'Could not reset student data.' })
    }
  }

  return (
    <div className="adm-drawer-backdrop" onClick={onClose}>
      <motion.aside
        className="adm-drawer"
        onClick={(e) => e.stopPropagation()}
        initial={reduceMotion ? false : { opacity: 0, x: 32 }}
        animate={{ opacity: 1, x: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, x: 32 }}
        transition={{ duration: 0.2 }}
        aria-label="Manage student quiz settings"
      >
        <header className="adm-drawer__head">
          <div>
            <h4>{data?.student?.name ?? 'Loading student…'}</h4>
            <p className="adm-subtitle" style={{ margin: 0 }}>
              {data?.student ? `Code ${data.student.kioskCode} · Grade ${data.student.grade} · ${data.student.school}` : 'Fetching record…'}
            </p>
          </div>
          <button type="button" className="adm-modal-close" onClick={onClose} aria-label="Close student drawer">
            ✕
          </button>
        </header>

        <div className="adm-drawer__body">
          {!canEdit ? (
            <div className="adm-notice">
              Reviewer role is read-only. Ask a Coordinator or Super Admin to edit accommodations or reset scores.
            </div>
          ) : null}

          {feedback ? (
            <div className={feedback.type === 'error' ? 'adm-error' : 'adm-verify-card'} style={{ marginTop: 0 }}>
              {feedback.message}
            </div>
          ) : null}

          {isLoading ? <p className="adm-subtitle">Loading student profile…</p> : null}
          {isError ? (
            <div className="aq-error" role="alert">
              <span>{error?.message ?? 'Failed to load student detail.'}</span>
              <button type="button" className="aq-btn aq-btn--ghost" onClick={() => refetch()}>Retry</button>
            </div>
          ) : null}

          {data ? (
            <>
              {/* 1. Quiz & Accessibility Profile */}
              <form className="adm-section-box" onSubmit={handleSaveProfile}>
                <div className="aq-page__top" style={{ marginBottom: 0 }}>
                  <h4>Quiz Accommodations &amp; Question Types</h4>
                  <span className="adm-tag">{profile.preset}</span>
                </div>

                <div className="adm-preset-row">
                  {Object.entries(QUIZ_PROFILE_PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      type="button"
                      disabled={!canEdit}
                      className={`aq-btn aq-btn--small ${profile.preset === key ? 'aq-btn--primary' : ''}`}
                      onClick={() => applyPreset(key)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div>
                  <span className="aq-field__label">Allowed Activity Types ({profile.allowedActivityTypes.length}/{ALL_ACTIVITY_TYPE_SLUGS.length})</span>
                  <div className="adm-check-grid">
                    {ALL_ACTIVITY_TYPE_SLUGS.map((slug) => {
                      const checked = profile.allowedActivityTypes.includes(slug)
                      return (
                        <label key={slug} className={`adm-check-card ${checked ? 'is-checked' : ''}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!canEdit}
                            onChange={() => toggleActivityType(slug)}
                          />
                          <span>{ACTIVITY_LABELS[slug] ?? slug}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>

                <div className="adm-grid-2">
                  <label className="aq-field">
                    <span className="aq-field__label">Difficulty Override</span>
                    <select
                      value={profile.difficultyOverride ?? ''}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          difficultyOverride: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                    >
                      <option value="">Auto (Use level default)</option>
                      {[1, 2, 3, 4, 5].map((d) => (
                        <option key={d} value={d}>Difficulty ★{d}</option>
                      ))}
                    </select>
                  </label>

                  <label className="aq-field">
                    <span className="aq-field__label">Grade Band Override</span>
                    <select
                      value={profile.gradeOverride ?? ''}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          gradeOverride: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                    >
                      <option value="">Registered Grade ({data.student.grade})</option>
                      {[6, 7, 8, 9, 10, 11].map((g) => (
                        <option key={g} value={g}>Grade {g} Questions</option>
                      ))}
                    </select>
                  </label>

                  <label className="aq-field">
                    <span className="aq-field__label">Extra Timer Seconds (0–300s)</span>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      step={15}
                      disabled={!canEdit || profile.untimed}
                      value={profile.extraTimeSeconds}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          extraTimeSeconds: Math.max(0, Math.min(300, Number(e.target.value) || 0)),
                        })
                      }
                    />
                  </label>

                  <label className="aq-field">
                    <span className="aq-field__label">Extra Hearts (0–5)</span>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      disabled={!canEdit}
                      value={profile.extraHearts}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          extraHearts: Math.max(0, Math.min(5, Number(e.target.value) || 0)),
                        })
                      }
                    />
                  </label>
                </div>

                <label className="aq-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(profile.untimed)}
                    disabled={!canEdit}
                    onChange={(e) => setProfile({ ...profile, untimed: e.target.checked })}
                  />
                  <span>Untimed / Relaxed Mode (disables round countdown auto-submit)</span>
                </label>

                <label className="aq-field">
                  <span className="aq-field__label">Coordinator Notes</span>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={profile.notes ?? ''}
                    placeholder="Optional notes for exhibition booth staff…"
                    onChange={(e) => setProfile({ ...profile, notes: e.target.value })}
                  />
                </label>

                {canEdit ? (
                  <button
                    type="submit"
                    className="aq-btn aq-btn--primary"
                    disabled={updateProfile.isPending}
                    style={{ alignSelf: 'flex-start' }}
                  >
                    {updateProfile.isPending ? 'Saving…' : 'Save Accommodations'}
                  </button>
                ) : null}
              </form>

              {/* 2. Special Access Level Unlocks */}
              <div className="adm-section-box">
                <h4>Level Unlocks (Special Access)</h4>
                {canEdit ? (
                  <form className="adm-grid-2" onSubmit={handleGrantAccess}>
                    <label className="aq-field">
                      <span className="aq-field__label">Stream</span>
                      <select
                        value={selectedStreamId}
                        onChange={(e) => {
                          setSelectedStreamId(e.target.value)
                          setSelectedLevelId('')
                        }}
                      >
                        {streams.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="aq-field">
                      <span className="aq-field__label">Level</span>
                      <select
                        value={selectedLevelId}
                        onChange={(e) => setSelectedLevelId(e.target.value)}
                      >
                        <option value="">All Levels in Stream</option>
                        {(activeStream?.levels ?? []).map((lvl) => (
                          <option key={lvl.id} value={lvl.id}>
                            Level {lvl.number} — {lvl.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="aq-field" style={{ gridColumn: '1 / -1' }}>
                      <span className="aq-field__label">Unlock Reason</span>
                      <div className="adm-inline-form">
                        <input
                          type="text"
                          value={grantReason}
                          onChange={(e) => setGrantReason(e.target.value)}
                          placeholder="Reason for special unlock"
                        />
                        <button type="submit" className="aq-btn aq-btn--primary" disabled={grantAccess.isPending}>
                          {grantAccess.isPending ? 'Unlocking…' : 'Unlock Level'}
                        </button>
                      </div>
                    </label>
                  </form>
                ) : null}

                {(data.specialAccess ?? []).length > 0 ? (
                  <ul className="adm-compact-list">
                    {data.specialAccess.map((grant) => (
                      <li key={grant.id}>
                        <div>
                          <strong>{grant.streamName}</strong> · {grant.levelName}
                          <div className="adm-subtitle" style={{ margin: 0 }}>{grant.reason}</div>
                        </div>
                        {canEdit ? (
                          <button
                            type="button"
                            className="aq-btn aq-btn--small aq-btn--danger"
                            disabled={revokeAccess.isPending}
                            onClick={() => revokeAccess.mutate(grant.id)}
                          >
                            Revoke
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="adm-subtitle" style={{ margin: 0 }}>No active special unlocks.</p>
                )}
              </div>

              {/* 3. Quiz Attempts & Resets */}
              <div className="adm-section-box">
                <div className="aq-page__top" style={{ marginBottom: 0 }}>
                  <h4>Quiz Attempts &amp; Score History</h4>
                  {canEdit ? (
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="aq-btn aq-btn--small"
                        onClick={() => setConfirmReset('sessions')}
                      >
                        Reset Sessions
                      </button>
                      <button
                        type="button"
                        className="aq-btn aq-btn--small aq-btn--danger"
                        onClick={() => setConfirmReset('all')}
                      >
                        Reset All Quiz Data
                      </button>
                    </div>
                  ) : null}
                </div>

                {confirmReset ? (
                  <div className="adm-error" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <span>
                      {confirmReset === 'sessions'
                        ? 'Clear all recorded quiz sessions and scores for this student?'
                        : 'Clear all quiz sessions, progression unlocks, and leaderboard scores for this student?'}
                    </span>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="button"
                        className="aq-btn aq-btn--small aq-btn--danger"
                        disabled={resetQuiz.isPending}
                        onClick={() => handleReset(confirmReset)}
                      >
                        {resetQuiz.isPending ? 'Resetting…' : 'Confirm Reset'}
                      </button>
                      <button
                        type="button"
                        className="aq-btn aq-btn--small"
                        onClick={() => setConfirmReset(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}

                {(data.sessions ?? []).length > 0 ? (
                  <ul className="adm-compact-list">
                    {data.sessions.map((sess) => (
                      <li key={sess.id}>
                        <div>
                          <strong>{sess.streamName} · Level {sess.levelNumber}</strong>{' '}
                          <span className={`aq-status aq-status--${sess.status === 'completed' ? 'published' : sess.status === 'active' ? 'pending' : 'archived'}`}>
                            {sess.status}
                          </span>
                          <div className="adm-subtitle" style={{ margin: 0 }}>
                            Score: <strong>{sess.totalScore}</strong>/300 · Code {sess.sessionCode}
                            {sess.result ? ` · ${sess.result}` : ''}
                          </div>
                        </div>
                        {canEdit && sess.status === 'active' ? (
                          <button
                            type="button"
                            className="aq-btn aq-btn--small aq-btn--danger"
                            disabled={abandonSession.isPending}
                            onClick={() => abandonSession.mutate(sess.id)}
                          >
                            Abandon
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="adm-subtitle" style={{ margin: 0 }}>No quiz sessions recorded yet.</p>
                )}
              </div>
            </>
          ) : null}
        </div>
      </motion.aside>
    </div>
  )
}

export default function AdminStudentsPage() {
  const { admin } = useAdminAuth()
  const canEdit = admin?.role !== 'reviewer'
  const [searchInput, setSearchInput] = useState('')
  const [offset, setOffset] = useState(0)
  const [selectedStudentId, setSelectedStudentId] = useState(null)
  const limit = 25
  const { copiedCode, copy } = useCopyCode()

  const { data, isLoading, isError, error, refetch } = useAdminStudentList({
    q: searchInput.trim(),
    limit,
    offset,
  })
  const students = data?.students ?? []
  const total = data?.total ?? students.length

  return (
    <section className="adm-panel aq-page">
      <div className="aq-page__top">
        <div>
          <h3>Students &amp; Special Quiz Controls</h3>
          <p className="adm-subtitle">
            {isLoading
              ? 'Loading student records…'
              : isError
                ? 'Could not load students.'
                : `${total} registered student${total !== 1 ? 's' : ''} · manage quiz activity types, timers, level unlocks, and attempts.`}
          </p>
        </div>
        <Link className="aq-btn aq-btn--primary" to="/student/register" target="_blank" rel="noopener">
          + Register Student ↗
        </Link>
      </div>

      <div className="adm-toolbar" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="search"
          className="adm-search"
          placeholder="Search by name or Kiosk Code (e.g. SQ-8A2F)…"
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.target.value)
            setOffset(0)
          }}
        />
        <button
          type="button"
          className="aq-btn aq-btn--ghost"
          onClick={() => refetch()}
          style={{ marginLeft: 'auto', whiteSpace: 'nowrap' }}
        >
          ↺ Refresh
        </button>
      </div>

      {isError ? (
        <div className="aq-error" role="alert">
          <div>
            ⚠️ {error?.message ?? 'Could not load students.'}
          </div>
          <button type="button" className="aq-btn aq-btn--ghost" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : null}

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Kiosk Code</th>
              <th>Grade</th>
              <th>Accommodations</th>
              <th>Missions</th>
              <th>Last Login</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)}

            {!isLoading &&
              !isError &&
              students.map((student) => {
                const accs = summarizeAccommodations(student.quizProfile)
                return (
                  <tr key={student.id}>
                    <td className="adm-td--bold">
                      <div>{student.name}</div>
                      <span className="adm-subtitle" style={{ fontSize: '0.76rem' }}>{student.school}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <code className="adm-code-chip">{student.kioskCode}</code>
                        <button
                          type="button"
                          className="aq-btn aq-btn--small aq-btn--bare"
                          onClick={() => copy(student.kioskCode)}
                          aria-label={`Copy kiosk code ${student.kioskCode}`}
                        >
                          {copiedCode === student.kioskCode ? '✓' : '📋'}
                        </button>
                      </div>
                    </td>
                    <td>Gr {student.grade}</td>
                    <td>
                      {accs.length > 0 ? (
                        <div className="adm-inline-tags">
                          {accs.map((label) => (
                            <span key={label} className="adm-tag">{label}</span>
                          ))}
                          {student.specialAccessCount > 0 ? (
                            <span className="adm-tag">{student.specialAccessCount} unlock{student.specialAccessCount > 1 ? 's' : ''}</span>
                          ) : null}
                        </div>
                      ) : student.specialAccessCount > 0 ? (
                        <span className="adm-tag">{student.specialAccessCount} unlock{student.specialAccessCount > 1 ? 's' : ''}</span>
                      ) : (
                        <span className="adm-subtitle" style={{ fontSize: '0.8rem' }}>Standard</span>
                      )}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {student.completedMissions ?? 0}/{student.missions ?? 0}
                    </td>
                    <td style={{ fontSize: '0.82rem' }}>{student.lastLogin}</td>
                    <td>
                      <button
                        type="button"
                        className="aq-btn aq-btn--small aq-btn--primary"
                        onClick={() => setSelectedStudentId(student.id)}
                      >
                        Manage Quiz
                      </button>
                    </td>
                  </tr>
                )
              })}

            {!isLoading && !isError && students.length === 0 ? (
              <tr>
                <td colSpan={7} className="aq-empty">
                  {searchInput ? 'No students match that search.' : 'No students registered yet.'}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {!isLoading && !isError && total > limit ? (
        <div className="aq-pagination">
          <span className="aq-pagination__label">
            Showing {offset + 1}–{Math.min(offset + limit, total)} of {total} students
          </span>
          <div className="aq-pagination__controls">
            <button
              type="button"
              className="aq-btn aq-btn--small"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - limit))}
            >
              ← Previous
            </button>
            <button
              type="button"
              className="aq-btn aq-btn--small"
              disabled={offset + limit >= total}
              onClick={() => setOffset(offset + limit)}
            >
              Next →
            </button>
          </div>
        </div>
      ) : null}

      <AnimatePresence>
        {selectedStudentId != null ? (
          <StudentManageDrawer
            studentId={selectedStudentId}
            canEdit={canEdit}
            onClose={() => setSelectedStudentId(null)}
          />
        ) : null}
      </AnimatePresence>
    </section>
  )
}
