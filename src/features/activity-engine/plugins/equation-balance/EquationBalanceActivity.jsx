import { useMemo, useRef, useState } from 'react'
import { computeSideLedger } from './equation-balance-controller.js'
import './equation-balance.css'

/**
 * Equation Balance — interactive STEM coefficient balancing activity.
 *
 * `descriptor` (client-safe):
 *   mode           'chemistry' | 'algebra'
 *   equationTitle  string
 *   minCoefficient number
 *   maxCoefficient number
 *   terms          { id, side, formula, unitWeight?, atoms? }[]
 *   allowRetry     boolean
 *
 * Never sees `correctAnswer`. Computes live atom counts or numeric weight
 * sums solely from public term metadata (`atoms` / `unitWeight`).
 */
export function EquationBalanceActivity({
  descriptor,
  hints = [],
  disabled = false,
  reducedMotion = false,
  submitted = false,
  onSubmit,
}) {
  const terms = descriptor?.terms ?? []
  const minCoeff = Number.isInteger(descriptor?.minCoefficient) ? descriptor.minCoefficient : 1
  const maxCoeff = Number.isInteger(descriptor?.maxCoefficient) ? descriptor.maxCoefficient : 10
  const initialVal = Math.max(minCoeff, Math.min(maxCoeff, 1))

  const [coeffs, setCoeffs] = useState(() =>
    Object.fromEntries(terms.map((t) => [t.id, initialVal]))
  )
  const [hintsRevealed, setHintsRevealed] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [announce, setAnnounce] = useState('')
  const startedAt = useRef(Date.now())

  const leftTerms = useMemo(() => terms.filter((t) => t.side === 'left'), [terms])
  const rightTerms = useMemo(() => terms.filter((t) => t.side === 'right'), [terms])
  const ledger = useMemo(() => computeSideLedger(terms, coeffs), [terms, coeffs])

  function stepCoeff(term, delta) {
    if (disabled || submitted) return
    const current = coeffs[term.id] ?? initialVal
    const next = Math.max(minCoeff, Math.min(maxCoeff, current + delta))
    if (next === current) return
    setCoeffs((prev) => ({ ...prev, [term.id]: next }))
    setAttempts((n) => n + 1)
    setAnnounce(`${term.formula} coefficient set to ${next}.`)
  }

  function resetAll() {
    if (disabled || submitted) return
    setCoeffs(Object.fromEntries(terms.map((t) => [t.id, initialVal])))
    setAnnounce('Equation coefficients reset.')
  }

  function revealNextHint() {
    if (hintsRevealed >= hints.length) return
    const next = hints[hintsRevealed]
    setHintsRevealed((n) => n + 1)
    setAnnounce(`Hint: ${next.text}`)
  }

  function handleSubmit() {
    if (disabled || submitted || terms.length === 0) return
    const coefficients = terms.map((t) => ({
      termId: t.id,
      value: coeffs[t.id] ?? initialVal,
    }))
    onSubmit({
      response: { coefficients },
      interactionMetrics: {
        attemptsUsed: Math.max(1, attempts),
        hintsUsed: hintsRevealed,
        timeTakenSec: Math.max(0, Math.round((Date.now() - startedAt.current) / 1000)),
      },
    })
  }

  // Balance beam angle clamped cleanly in [-10, 10] degrees
  const diff = ledger.leftWeight - ledger.rightWeight
  const tiltDeg = ledger.kind === 'none'
    ? 0
    : Math.max(-10, Math.min(10, -diff * 2.2))

  const operatorSymbol = descriptor.mode === 'algebra' ? '=' : '➔'

  return (
    <div
      className={`equation-balance-activity${reducedMotion ? ' reduced-motion' : ''}`}
      data-activity="equation-balance"
    >
      <p className="equation-balance-sr-live" role="status" aria-live="polite">
        {announce}
      </p>

      {descriptor.prompt ? <p className="equation-balance-prompt">{descriptor.prompt}</p> : null}
      <p className="equation-balance-instructions">
        {descriptor.instructions || 'Use the − and + steppers to adjust each coefficient until both sides balance.'}
      </p>

      <div className="equation-balance-scale-card">
        <div className="equation-balance-scale-head">
          <span>{descriptor.equationTitle}</span>
          {ledger.balanced !== null ? (
            <span className={`equation-balance-state ${ledger.balanced ? 'balanced' : 'unbalanced'}`}>
              {ledger.balanced ? '✓ Sides Equal' : 'Scale Unbalanced'}
            </span>
          ) : (
            <span className="equation-balance-state">{descriptor.mode === 'algebra' ? 'Algebra' : 'Stoichiometry'}</span>
          )}
        </div>

        <svg className="equation-balance-beam-svg" viewBox="0 0 360 88" aria-hidden="true">
          <polygon points="164,82 180,54 196,82" fill="rgba(56, 189, 248, 0.25)" stroke="#38bdf8" strokeWidth="2" />
          <g style={{ transform: `rotate(${tiltDeg}deg)`, transformOrigin: '180px 50px' }}>
            <line x1="48" y1="50" x2="312" y2="50" stroke={ledger.balanced ? '#34d399' : '#e2e8f0'} strokeWidth="4" strokeLinecap="round" />
            <circle cx="48" cy="50" r="8" fill={ledger.balanced ? '#34d399' : '#38bdf8'} />
            <circle cx="312" cy="50" r="8" fill={ledger.balanced ? '#34d399' : '#fbbf24'} />
          </g>
        </svg>

        <div className="equation-balance-formula-strip">
          <div className="equation-balance-side">
            {leftTerms.map((term, idx) => {
              const val = coeffs[term.id] ?? initialVal
              return (
                <div className="equation-balance-term-wrap" key={term.id}>
                  {idx > 0 ? <span className="equation-balance-op">+</span> : null}
                  <div className="equation-balance-term">
                    <div className="equation-balance-stepper" role="group" aria-label={`Coefficient for ${term.formula}`}>
                      <button
                        type="button"
                        className="equation-balance-step-btn"
                        disabled={disabled || submitted || val <= minCoeff}
                        onClick={() => stepCoeff(term, -1)}
                        aria-label={`Decrease ${term.formula}`}
                      >
                        −
                      </button>
                      <span className="equation-balance-coeff">{val}</span>
                      <button
                        type="button"
                        className="equation-balance-step-btn"
                        disabled={disabled || submitted || val >= maxCoeff}
                        onClick={() => stepCoeff(term, 1)}
                        aria-label={`Increase ${term.formula}`}
                      >
                        +
                      </button>
                    </div>
                    <span className="equation-balance-formula">{term.formula}</span>
                  </div>
                </div>
              )
            })}
          </div>

          <span className="equation-balance-arrow" aria-hidden="true">{operatorSymbol}</span>

          <div className="equation-balance-side">
            {rightTerms.map((term, idx) => {
              const val = coeffs[term.id] ?? initialVal
              return (
                <div className="equation-balance-term-wrap" key={term.id}>
                  {idx > 0 ? <span className="equation-balance-op">+</span> : null}
                  <div className="equation-balance-term">
                    <div className="equation-balance-stepper" role="group" aria-label={`Coefficient for ${term.formula}`}>
                      <button
                        type="button"
                        className="equation-balance-step-btn"
                        disabled={disabled || submitted || val <= minCoeff}
                        onClick={() => stepCoeff(term, -1)}
                        aria-label={`Decrease ${term.formula}`}
                      >
                        −
                      </button>
                      <span className="equation-balance-coeff">{val}</span>
                      <button
                        type="button"
                        className="equation-balance-step-btn"
                        disabled={disabled || submitted || val >= maxCoeff}
                        onClick={() => stepCoeff(term, 1)}
                        aria-label={`Increase ${term.formula}`}
                      >
                        +
                      </button>
                    </div>
                    <span className="equation-balance-formula">{term.formula}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {ledger.kind === 'atoms' ? (
          <div className="equation-balance-ledger" aria-label="Atom count balance">
            {ledger.atomRows.map((row) => (
              <div key={row.element} className={`equation-balance-atom ${row.balanced ? 'ok' : 'diff'}`}>
                <span>{row.element}</span>
                <strong>{row.left} {row.balanced ? '=' : '≠'} {row.right}</strong>
              </div>
            ))}
          </div>
        ) : null}

        {ledger.kind === 'weight' ? (
          <div className="equation-balance-ledger" aria-label="Numeric side comparison">
            <div className={`equation-balance-atom ${ledger.balanced ? 'ok' : 'diff'}`}>
              <span>Left vs Right</span>
              <strong>{ledger.leftWeight} {ledger.balanced ? '=' : '≠'} {ledger.rightWeight}</strong>
            </div>
          </div>
        ) : null}
      </div>

      <div className="equation-balance-controls">
        {hints.length > 0 ? (
          <button
            type="button"
            className="equation-balance-hint-btn"
            disabled={disabled || submitted || hintsRevealed >= hints.length}
            onClick={revealNextHint}
          >
            Hint{hintsRevealed > 0 ? ` (${hintsRevealed}/${hints.length})` : ''}
          </button>
        ) : null}
        {descriptor.allowRetry !== false ? (
          <button
            type="button"
            className="equation-balance-reset-btn"
            disabled={disabled || submitted}
            onClick={resetAll}
          >
            Reset
          </button>
        ) : null}
        <button
          type="button"
          className="equation-balance-submit"
          disabled={disabled || submitted}
          onClick={handleSubmit}
        >
          {submitted ? 'Submitted' : 'Submit Balanced Equation'}
        </button>
      </div>

      {hintsRevealed > 0 ? (
        <ul className="equation-balance-hints">
          {hints.slice(0, hintsRevealed).map((hint) => (
            <li key={hint.id} className="equation-balance-hint">
              <span className="equation-balance-hint-level">Hint {hint.level}</span>
              {hint.text}
            </li>
          ))}
        </ul>
      ) : null}

      {submitted ? (
        <p className="equation-balance-instructions" role="status">
          Response captured — the server will verify your coefficients.
        </p>
      ) : null}
    </div>
  )
}

export default EquationBalanceActivity
