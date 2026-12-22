import { useRef, useState } from 'react'
import { DiagramLabelScene } from './DiagramLabelScene.jsx'
import './diagram-label.css'

/**
 * Diagram Label — interactive STEM schematic hotspot labeling activity.
 *
 * `descriptor` (client-safe):
 *   diagramId     string
 *   diagramTitle  string
 *   hotspots      { id, x, y, clue }[]
 *   labels        { id, text }[]
 *   allowRetry    boolean
 *
 * Student taps a label chip then taps a numbered pin on the diagram (or drags
 * on pointer devices), or clears an assigned pin. `correctAnswer` never
 * reaches this component.
 */
export function DiagramLabelActivity({
  descriptor,
  hints = [],
  disabled = false,
  reducedMotion = false,
  submitted = false,
  onSubmit,
}) {
  const hotspots = descriptor?.hotspots ?? []
  const labels = descriptor?.labels ?? []

  const [assignments, setAssignments] = useState({}) // hotspotId -> labelId
  const [selectedLabelId, setSelectedLabelId] = useState(null)
  const [activeHotspotId, setActiveHotspotId] = useState(null)
  const [hintsRevealed, setHintsRevealed] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [announce, setAnnounce] = useState('')
  const startedAt = useRef(Date.now())

  const labelById = new Map(labels.map((l) => [l.id, l]))
  const assignedLabelIds = new Set(Object.values(assignments))
  const placedCount = Object.keys(assignments).length

  function assignLabelToHotspot(hotspotId, labelId) {
    if (disabled || submitted) return
    const next = { ...assignments }
    // Ensure one label sits on at most one pin at a time (move cleanly if reassigned)
    for (const [hid, lid] of Object.entries(next)) {
      if (lid === labelId) delete next[hid]
    }
    next[hotspotId] = labelId
    setAssignments(next)
    setSelectedLabelId(null)
    setActiveHotspotId(hotspotId)
    setAttempts((n) => n + 1)
    const hsIdx = hotspots.findIndex((h) => h.id === hotspotId)
    const lblText = labelById.get(labelId)?.text ?? labelId
    setAnnounce(`Assigned "${lblText}" to pin ${hsIdx + 1}.`)
  }

  function clearHotspot(hotspotId) {
    if (disabled || submitted || !assignments[hotspotId]) return
    const next = { ...assignments }
    delete next[hotspotId]
    setAssignments(next)
    setAnnounce('Pin label removed.')
  }

  function handleLabelClick(labelId) {
    if (disabled || submitted) return
    if (activeHotspotId && !assignments[activeHotspotId]) {
      assignLabelToHotspot(activeHotspotId, labelId)
      return
    }
    const next = selectedLabelId === labelId ? null : labelId
    setSelectedLabelId(next)
    const lblText = labelById.get(labelId)?.text ?? labelId
    setAnnounce(next ? `Selected label "${lblText}". Now tap a numbered pin on the diagram.` : 'Label deselected.')
  }

  function handleHotspotClick(hotspotId) {
    if (disabled || submitted) return
    if (selectedLabelId) {
      assignLabelToHotspot(hotspotId, selectedLabelId)
      return
    }
    if (assignments[hotspotId]) {
      clearHotspot(hotspotId)
      return
    }
    const nextActive = activeHotspotId === hotspotId ? null : hotspotId
    setActiveHotspotId(nextActive)
    const hsIdx = hotspots.findIndex((h) => h.id === hotspotId)
    setAnnounce(nextActive ? `Pin ${hsIdx + 1} focused. Tap a label chip to place it here.` : 'Pin deselected.')
  }

  function resetAll() {
    if (disabled || submitted) return
    setAssignments({})
    setSelectedLabelId(null)
    setActiveHotspotId(null)
    setAnnounce('Diagram reset.')
  }

  function revealNextHint() {
    if (hintsRevealed >= hints.length) return
    const next = hints[hintsRevealed]
    setHintsRevealed((n) => n + 1)
    setAnnounce(`Hint: ${next.text}`)
  }

  function handleSubmit() {
    if (placedCount === 0 || disabled || submitted) return
    const placements = Object.entries(assignments).map(([hotspotId, labelId]) => ({ hotspotId, labelId }))
    onSubmit({
      response: { placements },
      interactionMetrics: {
        attemptsUsed: Math.max(1, attempts),
        hintsUsed: hintsRevealed,
        timeTakenSec: Math.max(0, Math.round((Date.now() - startedAt.current) / 1000)),
      },
    })
  }

  return (
    <div
      className={`diagram-label-activity${reducedMotion ? ' reduced-motion' : ''}`}
      data-activity="diagram-label"
    >
      <p className="diagram-label-sr-live" role="status" aria-live="polite">
        {announce}
      </p>

      {descriptor.prompt ? <p className="diagram-label-prompt">{descriptor.prompt}</p> : null}
      <p className="diagram-label-instructions">
        {descriptor.instructions || 'Tap a label from the bank, then tap the numbered pin on the diagram where it belongs.'}
      </p>

      <div className="diagram-label-stage">
        <div className="diagram-label-canvas-card">
          <div className="diagram-label-canvas-head">
            <span>{descriptor.diagramTitle}</span>
            <span className="diagram-label-counter">{placedCount} / {hotspots.length} labeled</span>
          </div>

          <div className="diagram-label-viewport">
            <DiagramLabelScene
              diagramId={descriptor.diagramId}
              diagramTitle={descriptor.diagramTitle}
            />

            {hotspots.map((hs, idx) => {
              const assignedId = assignments[hs.id]
              const assignedLabel = assignedId ? labelById.get(assignedId) : null
              const isSelected = activeHotspotId === hs.id
              return (
                <button
                  key={hs.id}
                  type="button"
                  className={[
                    'diagram-label-pin',
                    assignedLabel ? 'filled' : '',
                    isSelected ? 'focused' : '',
                  ].filter(Boolean).join(' ')}
                  style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
                  disabled={disabled || submitted}
                  onClick={() => handleHotspotClick(hs.id)}
                  onDragOver={(e) => {
                    if (!disabled && !submitted) e.preventDefault()
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    const draggedId = e.dataTransfer.getData('text/plain')
                    if (draggedId && labelById.has(draggedId)) {
                      assignLabelToHotspot(hs.id, draggedId)
                    }
                  }}
                  aria-label={`Pin ${idx + 1}${hs.clue ? ` (${hs.clue})` : ''}${assignedLabel ? `: ${assignedLabel.text}` : ': unassigned'}`}
                >
                  <span className="diagram-label-pin-num">{idx + 1}</span>
                  {assignedLabel ? (
                    <span className="diagram-label-pin-tag">{assignedLabel.text}</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>

        <div className="diagram-label-deck">
          <div className="diagram-label-bank">
            <p className="diagram-label-bank-title">Label Bank</p>
            <div className="diagram-label-chips">
              {labels.map((lbl) => {
                const used = assignedLabelIds.has(lbl.id)
                const selected = selectedLabelId === lbl.id
                return (
                  <button
                    key={lbl.id}
                    type="button"
                    className={[
                      'diagram-label-chip',
                      selected ? 'selected' : '',
                      used ? 'used' : '',
                    ].filter(Boolean).join(' ')}
                    draggable={!disabled && !submitted && !reducedMotion}
                    disabled={disabled || submitted}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', lbl.id)}
                    onClick={() => handleLabelClick(lbl.id)}
                  >
                    {lbl.text}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="diagram-label-legend">
            <p className="diagram-label-bank-title">Pin Clues &amp; Assignments</p>
            <ul className="diagram-label-pin-list">
              {hotspots.map((hs, idx) => {
                const assignedId = assignments[hs.id]
                const assignedLabel = assignedId ? labelById.get(assignedId) : null
                return (
                  <li key={hs.id} className="diagram-label-pin-row">
                    <span className="diagram-label-row-num">{idx + 1}</span>
                    <span className="diagram-label-row-clue">{hs.clue || `Marker ${idx + 1}`}</span>
                    {assignedLabel ? (
                      <button
                        type="button"
                        className="diagram-label-row-clear"
                        disabled={disabled || submitted}
                        onClick={() => clearHotspot(hs.id)}
                        title="Remove label"
                      >
                        {assignedLabel.text} ✕
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="diagram-label-row-assign"
                        disabled={disabled || submitted || !selectedLabelId}
                        onClick={() => handleHotspotClick(hs.id)}
                      >
                        {selectedLabelId ? 'Place here' : 'Unlabeled'}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>

      <div className="diagram-label-controls">
        {hints.length > 0 ? (
          <button
            type="button"
            className="diagram-label-hint-btn"
            disabled={disabled || submitted || hintsRevealed >= hints.length}
            onClick={revealNextHint}
          >
            Hint{hintsRevealed > 0 ? ` (${hintsRevealed}/${hints.length})` : ''}
          </button>
        ) : null}
        {descriptor.allowRetry !== false ? (
          <button
            type="button"
            className="diagram-label-reset-btn"
            disabled={disabled || submitted}
            onClick={resetAll}
          >
            Reset
          </button>
        ) : null}
        <button
          type="button"
          className="diagram-label-submit"
          disabled={placedCount === 0 || disabled || submitted}
          onClick={handleSubmit}
        >
          {submitted ? 'Submitted' : `Submit (${placedCount}/${hotspots.length} labeled)`}
        </button>
      </div>

      {hintsRevealed > 0 ? (
        <ul className="diagram-label-hints">
          {hints.slice(0, hintsRevealed).map((hint) => (
            <li key={hint.id} className="diagram-label-hint">
              <span className="diagram-label-hint-level">Hint {hint.level}</span>
              {hint.text}
            </li>
          ))}
        </ul>
      ) : null}

      {submitted ? (
        <p className="diagram-label-instructions" role="status">
          Response captured — the server will verify each diagram pin.
        </p>
      ) : null}
    </div>
  )
}

export default DiagramLabelActivity
