import { useState, useMemo } from 'react'
import RoundActivity from '../features/game-session/activity/activity-renderer.jsx'
import { getClientEngine } from '../features/admin-questions/validation/validate-draft.js'
import './admin.css'
import './admin-modal.css'

function OfficialCorrectAnswerView({ question }) {
  if (!question || !question.correctAnswer) {
    return (
      <div className="adm-answer-card">
        <h4>🎯 Official Correct Answer (Admin View)</h4>
        <p className="adm-answer-empty">No explicit correct answer specified on this question object.</p>
      </div>
    )
  }

  const { activityType, payload = {}, correctAnswer = {} } = question

  const formatAnswerDetails = () => {
    try {
      if (activityType === 'drag-drop') {
        const mappings = correctAnswer.mappings || []
        const itemMap = new Map((payload.items || []).map((i) => [i.id, i.label]))
        const zoneMap = new Map((payload.zones || []).map((z) => [z.id, z.label]))
        if (mappings.length > 0) {
          return (
            <ul className="adm-answer-list">
              {mappings.map((m, idx) => {
                const targetZone = m.zoneIds
                  ? m.zoneIds.map((zid) => zoneMap.get(zid) || zid).join(' / ')
                  : zoneMap.get(m.zoneId) || m.zoneId
                return (
                  <li key={idx}>
                    <strong className="adm-answer-item">{itemMap.get(m.itemId) || m.itemId}</strong>
                    <span className="adm-answer-arrow"> ➔ </span>
                    <span className="adm-answer-target">{targetZone}</span>
                  </li>
                )
              })}
            </ul>
          )
        }
      }

      if (activityType === 'matching') {
        const pairs = correctAnswer.pairs || []
        const leftMap = new Map((payload.leftCards || payload.items || []).map((c) => [c.id, c.text || c.label]))
        const rightMap = new Map((payload.rightTargets || payload.targets || []).map((t) => [t.id, t.text || t.label]))
        if (pairs.length > 0) {
          return (
            <ul className="adm-answer-list">
              {pairs.map((p, idx) => (
                <li key={idx}>
                  <strong className="adm-answer-item">{p.leftText || leftMap.get(p.leftId) || p.leftId}</strong>
                  <span className="adm-answer-arrow"> ➔ </span>
                  <span className="adm-answer-target">{p.rightText || rightMap.get(p.rightId) || p.rightId}</span>
                </li>
              ))}
            </ul>
          )
        }
      }

      if (activityType === 'ordering') {
        const seq = correctAnswer.sequence || correctAnswer.order || []
        const itemMap = new Map((payload.items || []).map((i) => [i.id, i.label || i.text]))
        if (seq.length > 0) {
          return (
            <ol className="adm-answer-ol">
              {seq.map((id, idx) => (
                <li key={idx}>
                  <strong>{itemMap.get(id) || id}</strong>
                </li>
              ))}
            </ol>
          )
        }
      }

      if (activityType === 'sorting') {
        const buckets = correctAnswer.buckets || correctAnswer.categories || {}
        const catMap = new Map((payload.categories || []).map((c) => [c.id, c.label]))
        const itemMap = new Map((payload.items || []).map((i) => [i.id, i.label]))
        const entries = Object.entries(buckets)
        if (entries.length > 0) {
          return (
            <div className="adm-answer-group">
              {entries.map(([catId, itemIds]) => (
                <div key={catId} className="adm-answer-bucket">
                  <span className="adm-answer-bucket-title">{catMap.get(catId) || catId}:</span>
                  <span className="adm-answer-bucket-items">
                    {(Array.isArray(itemIds) ? itemIds : [itemIds])
                      .map((id) => itemMap.get(id) || id)
                      .join(', ')}
                  </span>
                </div>
              ))}
            </div>
          )
        }
      }

      if (activityType === 'fill-complete') {
        const blanks = correctAnswer.blanks || correctAnswer.answers || {}
        if (Array.isArray(blanks) && blanks.length > 0) {
          return (
            <ul className="adm-answer-list">
              {blanks.map((b, idx) => (
                <li key={b.blankId ?? idx}>
                  <strong className="adm-answer-item">Blank [{b.blankId ?? idx + 1}]:</strong>
                  <span className="adm-answer-target">
                    {Array.isArray(b.accepted) ? b.accepted.join(' / ') : String(b.value ?? b.answer ?? '')}
                  </span>
                </li>
              ))}
            </ul>
          )
        }
        const entries = typeof blanks === 'object' ? Object.entries(blanks) : []
        if (entries.length > 0) {
          return (
            <ul className="adm-answer-list">
              {entries.map(([key, val]) => (
                <li key={key}>
                  <strong className="adm-answer-item">Blank [{key}]:</strong>
                  <span className="adm-answer-target">{Array.isArray(val) ? val.join(' / ') : String(val)}</span>
                </li>
              ))}
            </ul>
          )
        }
      }

      if (activityType === 'pattern') {
        const nextVal =
          correctAnswer.missingValue ??
          correctAnswer.nextValue ??
          correctAnswer.targetValue ??
          correctAnswer.answer ??
          (Array.isArray(correctAnswer.acceptedValues) ? correctAnswer.acceptedValues.join(' / ') : undefined)
        const rule = correctAnswer.rule || payload.rule
        return (
          <div className="adm-answer-simple">
            Target Value: <strong>{String(nextVal ?? 'See payload')}</strong>
            {rule ? <span> (Rule: {rule})</span> : null}
          </div>
        )
      }

      if (activityType === 'memory') {
        const pairs = correctAnswer.pairs || correctAnswer.groups || []
        const cardMap = new Map((payload.cards || []).map((c) => [c.id, c.text || c.label]))
        if (pairs.length > 0) {
          return (
            <ul className="adm-answer-list">
              {pairs.map((p, idx) => {
                const a = Array.isArray(p) ? p[0] : p.cardA ?? p.firstId
                const b = Array.isArray(p) ? p[1] : p.cardB ?? p.secondId
                return (
                  <li key={idx}>
                    Pair {idx + 1}: <strong>{cardMap.get(a) || a}</strong> ↔ <strong>{cardMap.get(b) || b}</strong>
                  </li>
                )
              })}
            </ul>
          )
        }
      }

      if (activityType === 'scenario-challenge') {
        const decisions = payload.decisions || []
        const optimalPath = correctAnswer.optimalPath || correctAnswer.steps || []
        return (
          <div className="adm-answer-simple">
            {optimalPath.length > 0 ? (
              <ol className="adm-answer-list">
                {optimalPath.map((step, i) => {
                  const decision = decisions.find((d) => d.id === step.decisionId)
                  const opt = decision?.options?.find((o) => o.id === step.optionId)
                  return (
                    <li key={step.decisionId ?? i}>
                      {decision?.text ? `${decision.text} → ` : ''}
                      <strong>{opt?.text || opt?.label || step.optionId}</strong>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <span>No optimal path specified on this question object.</span>
            )}
          </div>
        )
      }

      if (activityType === 'number-logic') {
        const targetVal =
          correctAnswer.expected ??
          correctAnswer.targetValue ??
          correctAnswer.answer ??
          correctAnswer.value ??
          (Array.isArray(correctAnswer.accepted) ? correctAnswer.accepted.join(' / ') : undefined)
        return (
          <div className="adm-answer-simple">
            Numeric Solution: <strong>{String(targetVal ?? 'See JSON')}</strong>
          </div>
        )
      }

      if (activityType === 'find-word') {
        const words = correctAnswer.words || correctAnswer.placements || []
        if (words.length > 0) {
          return (
            <ul className="adm-answer-list">
              {words.map((w, idx) => (
                <li key={w.id ?? w.wordId ?? idx}>
                  <strong className="adm-answer-item">{w.word || w.wordId}</strong>{' '}
                  <span className="adm-answer-target">
                    (row {w.start?.row ?? w.startRow}, col {w.start?.col ?? w.startCol} → row {w.end?.row ?? w.endRow}, col {w.end?.col ?? w.endCol})
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      }

      if (activityType === 'diagram-label') {
        const placements = correctAnswer.placements || []
        const labelMapById = new Map((payload.labels || []).map((l) => [l.id, l.text]))
        const hotspots = payload.hotspots || []
        if (placements.length > 0) {
          return (
            <ul className="adm-answer-list">
              {placements.map((p, idx) => {
                const hsIdx = hotspots.findIndex((h) => h.id === p.hotspotId)
                return (
                  <li key={p.hotspotId ?? idx}>
                    <strong className="adm-answer-item">Pin {hsIdx >= 0 ? hsIdx + 1 : p.hotspotId}</strong>
                    <span className="adm-answer-arrow"> ➔ </span>
                    <span className="adm-answer-target">{labelMapById.get(p.labelId) || p.labelId}</span>
                  </li>
                )
              })}
            </ul>
          )
        }
      }

      if (activityType === 'equation-balance') {
        const coeffs = correctAnswer.coefficients || []
        const coeffById = new Map(coeffs.map((c) => [c.termId, c.value]))
        const terms = payload.terms || []
        if (terms.length > 0 && coeffs.length > 0) {
          const left = terms.filter((t) => t.side === 'left').map((t) => `${coeffById.get(t.id) ?? 1} ${t.formula}`).join(' + ')
          const right = terms.filter((t) => t.side === 'right').map((t) => `${coeffById.get(t.id) ?? 1} ${t.formula}`).join(' + ')
          return (
            <div className="adm-answer-simple">
              Balanced Equation: <strong>{left} {payload.mode === 'algebra' ? '=' : '➔'} {right}</strong>
            </div>
          )
        }
      }
    } catch {
      // Fall through to JSON rendering
    }

    return <pre className="adm-preview-json">{JSON.stringify(correctAnswer, null, 2)}</pre>
  }

  return (
    <div className="adm-answer-card">
      <h4>🎯 Official Correct Answer (Admin View)</h4>
      {formatAnswerDetails()}
    </div>
  )
}

export default function AdminActivityPreviewModal({ question, onClose }) {
  const [submitted, setSubmitted] = useState(false)
  const [userResponse, setUserResponse] = useState(null)

  const roundDescriptor = useMemo(() => {
    if (!question) return null
    try {
      const engine = getClientEngine()
      const renderDescriptor = engine.has(question.activityType)
        ? engine.render(question.activityType, {
            question: {
              prompt: question.prompt || '',
              instructions: question.instructions || '',
              payload: question.payload || {},
            },
          })
        : {
            activityType: question.activityType,
            prompt: question.prompt || '',
            instructions: question.instructions || '',
            payload: question.payload || {},
          }

      return {
        activityType: question.activityType,
        prompt: question.prompt,
        hints: question.hints || [],
        activity: renderDescriptor,
      }
    } catch (err) {
      console.warn('Failed to build render descriptor for preview:', err)
      return {
        activityType: question.activityType,
        prompt: question.prompt,
        hints: question.hints || [],
        activity: {
          activityType: question.activityType,
          prompt: question.prompt || '',
          instructions: question.instructions || '',
          payload: question.payload || {},
        },
      }
    }
  }, [question])

  if (!question) return null

  const handleTestSubmit = (res) => {
    setUserResponse(res)
    setSubmitted(true)
  }

  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div className="adm-modal-content" onClick={(e) => e.stopPropagation()}>
        <header className="adm-modal-header">
          <div>
            <div className="adm-modal-tags">
              <span className="aq-type">{question.activityType?.replace(/-/g, ' ')}</span>
              <span className="aq-status aq-status--published">{question.status}</span>
              <span className="adm-tag">Grade {question.gradeMin}–{question.gradeMax}</span>
              <span className="adm-tag">★ {question.difficulty}</span>
            </div>
            <h3 className="adm-modal-title">{question.prompt || 'Activity Live Preview'}</h3>
          </div>
          <button type="button" className="adm-modal-close" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </header>

        <div className="adm-modal-body">
          <div className="adm-preview-box">
            {roundDescriptor ? (
              <RoundActivity
                round={roundDescriptor}
                disabled={submitted}
                submitted={submitted}
                onSubmit={handleTestSubmit}
              />
            ) : (
              <p className="aq-preview__empty">Could not load preview descriptor for this question.</p>
            )}
          </div>

          <OfficialCorrectAnswerView question={question} />

          {submitted ? (
            <div className="adm-preview-feedback">
              <p>✔️ Test response captured:</p>
              <pre className="adm-preview-json">{JSON.stringify(userResponse, null, 2)}</pre>
              <button
                type="button"
                className="aq-btn aq-btn--primary"
                onClick={() => {
                  setSubmitted(false)
                  setUserResponse(null)
                }}
              >
                Reset Activity Test
              </button>
            </div>
          ) : null}
        </div>

        <footer className="adm-modal-footer">
          <span className="adm-footnote">Admin Activity Sandbox Preview Mode</span>
          <button type="button" className="aq-btn" onClick={onClose}>
            Close Preview
          </button>
        </footer>
      </div>
    </div>
  )
}
