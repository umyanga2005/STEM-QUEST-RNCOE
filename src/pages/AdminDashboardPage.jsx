import { Link } from 'react-router'
import { useAdminAuth } from '../features/admin-auth/auth/admin-auth-context.js'
import { useQuestionHealth, useReviewQueue } from '../features/admin-questions/queries/queries.js'
import { useAdminSettings } from '../features/admin/queries/settings-queries.js'
import './admin.css'

export default function AdminDashboardPage() {
  const { admin } = useAdminAuth()
  const { data: healthData, isLoading: loadingQuestions } = useQuestionHealth()
  const { data: reviewData } = useReviewQueue()
  const { data: settingsData } = useAdminSettings()

  const reviewQueue = reviewData?.questions ?? reviewData?.queue ?? []
  const runtime = settingsData?.runtime

  const totalQuestions = healthData?.total ?? 0
  const publishedCount = healthData?.byStatus?.published ?? 0
  const draftCount = healthData?.byStatus?.draft ?? 0
  const reviewCount = reviewQueue.length
  const lowPoolGroups = (healthData?.lowPoolGroups ?? []).map((g) => [
    `${g.stream} · Level ${g.level}`,
    g.count,
  ])

  return (
    <section className="adm-panel aq-page">
      <div className="aq-page__top">
        <div>
          <h3>Dashboard Overview</h3>
          <p className="adm-subtitle">
            Welcome back{admin?.displayName ? `, ${admin.displayName}` : ''}. System health and RNCOE exhibition status.
          </p>
        </div>
        <Link className="aq-btn aq-btn--primary" to="/admin/questions/new">
          + New Question
        </Link>
      </div>

      <div className="adm-grid-4">
        <div className="adm-stat-card">
          <span className="adm-stat-card__label" style={{ color: '#38bdf8' }}>Question Bank</span>
          <span className="adm-stat-card__val">{loadingQuestions ? '…' : totalQuestions}</span>
          <span className="adm-stat-card__sub">Total Catalogue</span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-card__label" style={{ color: '#34d399' }}>Published Live</span>
          <span className="adm-stat-card__val">{loadingQuestions ? '…' : publishedCount}</span>
          <span className="adm-stat-card__sub">Kiosk Selectable</span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-card__label" style={{ color: '#fbbf24' }}>Drafts &amp; Revisions</span>
          <span className="adm-stat-card__val">{loadingQuestions ? '…' : draftCount}</span>
          <span className="adm-stat-card__sub">In Progress</span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-card__label" style={{ color: '#a855f7' }}>Review Queue</span>
          <span className="adm-stat-card__val">{reviewCount}</span>
          <span className="adm-stat-card__sub">Awaiting Approval</span>
        </div>
      </div>

      {!loadingQuestions && lowPoolGroups.length > 0 ? (
        <div className="adm-section-box" style={{ marginTop: '1rem' }}>
          <h4>⚠️ Question Pool Health</h4>
          <p className="adm-subtitle">
            These stream/level combinations have fewer than 3 published questions — students cannot start a session there until more are published.
          </p>
          <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.25rem' }}>
            {lowPoolGroups.map(([group, count]) => (
              <li key={group} style={{ color: '#fbbf24' }}>
                {group} — {count} published question{count === 1 ? '' : 's'}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="adm-grid-2">
        <div className="adm-section-box">
          <h4>Quick Actions</h4>
          <div className="adm-quick-actions">
            <Link className="adm-quick-btn" to="/admin/students">
              👥 Student Quiz Controls
            </Link>
            <Link className="adm-quick-btn" to="/admin/questions">
              📚 Question Builder
            </Link>
            <Link className="adm-quick-btn" to="/admin/questions/review">
              🔍 Review Queue {reviewCount > 0 ? `(${reviewCount})` : ''}
            </Link>
            <Link className="adm-quick-btn" to="/admin/settings">
              ⚙️ Settings &amp; Staff
            </Link>
            <Link className="adm-quick-btn" to="/leaderboards" target="_blank">
              🏆 Public Leaderboards ↗
            </Link>
          </div>
        </div>

        <div className="adm-section-box">
          <h4>System Status</h4>
          <dl className="adm-dl">
            <dt>Storage Mode</dt>
            <dd>
              <span className="aq-status aq-status--published">
                {runtime?.mode === 'supabase' ? 'Supabase Connected' : 'Hybrid Demo Mode'}
              </span>
            </dd>
            <dt>Signed In Role</dt>
            <dd style={{ textTransform: 'capitalize' }}>{admin?.role ?? 'admin'}</dd>
            <dt>Free-Tier Guard</dt>
            <dd>On-Demand Fetch + 15s Server Cache</dd>
            <dt>Active Engine</dt>
            <dd>12 Activity Types · Adaptive Accommodations</dd>
          </dl>
        </div>
      </div>
    </section>
  )
}