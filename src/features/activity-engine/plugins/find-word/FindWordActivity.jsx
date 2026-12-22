import { useEffect, useMemo, useRef, useState } from 'react'
import './find-word.css'

/**
 * Find the Word — word-search grid activity.
 *
 * `descriptor` (client-safe, from the find-word plugin's `render()`):
 *   prompt        string
 *   instructions  string
 *   grid          string[][] — rows of single letters
 *   words         { id, label }[]
 *   allowRetry    boolean
 *
 * Correct-answer placements are NEVER sent to the client — the student
 * selects a start + end cell (tap-first/tap-last OR pointer swipe) and the
 * server validates the coordinates. `onSubmit` receives
 * `{ response: { selections }, interactionMetrics }`.
 */
export function FindWordActivity({
  descriptor,
  hints = [],
  disabled = false,
  reducedMotion = false,
  submitted = false,
  onSubmit,
}) {
  const [foundWords, setFoundWords] = useState({}) // wordId -> { startRow, startCol, endRow, endCol }
  const [anchor, setAnchor] = useState(null) // { row, col } — first tap
  const [dragStart, setDragStart] = useState(null) // { row, col } — pointer swipe start
  const [dragEnd, setDragEnd] = useState(null) // { row, col } — pointer swipe end
  const [wrongCells, setWrongCells] = useState([])
  const [hintsRevealed, setHintsRevealed] = useState(0)
  const [announce, setAnnounce] = useState('')
  const suppressNextClickRef = useRef(false)
  const wrongTimerRef = useRef(null)
  const startedAt = useRef(Date.now())

  useEffect(() => () => clearTimeout(wrongTimerRef.current), [])

  const foundCount = Object.keys(foundWords).length

  function getCellsBetween(r1, c1, r2, c2) {
    const dr = Math.sign(r2 - r1)
    const dc = Math.sign(c2 - c1)
    const len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1)) + 1
    return Array.from({ length: len }, (_, i) => ({ row: r1 + i * dr, col: c1 + i * dc }))
  }

  function isAlignedLine(r1, c1, r2, c2) {
    if (r1 === r2 && c1 === c2) return false
    const dr = Math.abs(r2 - r1)
    const dc = Math.abs(c2 - c1)
    return dr === 0 || dc === 0 || dr === dc
  }

  function isInFoundPath(row, col) {
    return Object.values(foundWords).some(({ startRow, startCol, endRow, endCol }) =>
      getCellsBetween(startRow, startCol, endRow, endCol).some((c) => c.row === row && c.col === col)
    )
  }

  const previewCells = useMemo(() => {
    if (!dragStart || !dragEnd) return []
    if (!isAlignedLine(dragStart.row, dragStart.col, dragEnd.row, dragEnd.col)) {
      return [dragStart]
    }
    return getCellsBetween(dragStart.row, dragStart.col, dragEnd.row, dragEnd.col)
  }, [dragStart, dragEnd])

  function evaluateLine(r1, c1, r2, c2) {
    if (!isAlignedLine(r1, c1, r2, c2)) {
      setAnnounce('Selection must be in a straight line — horizontal, vertical, or diagonal. Try again.')
      return
    }

    const sel = { startRow: r1, startCol: c1, endRow: r2, endCol: c2 }
    const cells = getCellsBetween(r1, c1, r2, c2)
    const word = cells.map((c) => descriptor.grid[c.row][c.col]).join('').toUpperCase()

    const match = descriptor.words.find((w) => {
      const label = w.label.toUpperCase().replace(/\s/g, '')
      return label === word || label === word.split('').reverse().join('')
    })

    if (match && !foundWords[match.id]) {
      setFoundWords((prev) => ({ ...prev, [match.id]: sel }))
      setAnnounce(`Found: ${match.label}!`)
    } else {
      if (!reducedMotion) {
        setWrongCells(cells)
        clearTimeout(wrongTimerRef.current)
        wrongTimerRef.current = setTimeout(() => setWrongCells([]), 400)
      }
      setAnnounce('Not a matching word. Try a different selection.')
    }
  }

  function handleCellClick(row, col) {
    if (disabled || submitted) return
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false
      return
    }

    if (!anchor) {
      setAnchor({ row, col })
      setAnnounce(
        `Selected letter ${descriptor.grid[row][col]} at row ${row + 1}, column ${col + 1}. Now tap the last letter of your word.`
      )
      return
    }

    const { row: r1, col: c1 } = anchor
    setAnchor(null)
    if (row === r1 && col === c1) {
      setAnnounce('Selection cleared.')
      return
    }
    evaluateLine(r1, c1, row, col)
  }

  function cellFromPoint(clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY)
    const cell = el && typeof el.closest === 'function' ? el.closest('[data-row][data-col]') : null
    if (!cell) return null
    const row = Number(cell.dataset.row)
    const col = Number(cell.dataset.col)
    if (!Number.isInteger(row) || !Number.isInteger(col)) return null
    return { row, col }
  }

  function handleGridPointerDown(event) {
    if (disabled || submitted || reducedMotion) return
    const start = cellFromPoint(event.clientX, event.clientY)
    if (!start) return
    setDragStart(start)
    setDragEnd(start)
  }

  function handleGridPointerMove(event) {
    if (!dragStart || disabled || submitted || reducedMotion) return
    const over = cellFromPoint(event.clientX, event.clientY)
    if (over) setDragEnd(over)
  }

  function handleGridPointerUp(event) {
    if (!dragStart) return
    const start = dragStart
    const end = cellFromPoint(event.clientX, event.clientY) ?? dragEnd
    setDragStart(null)
    setDragEnd(null)
    if (end && (end.row !== start.row || end.col !== start.col)) {
      suppressNextClickRef.current = true
      setAnchor(null)
      evaluateLine(start.row, start.col, end.row, end.col)
    }
  }

  function revealNextHint() {
    if (hintsRevealed >= hints.length) return
    const next = hints[hintsRevealed]
    setHintsRevealed((n) => n + 1)
    setAnnounce(`Hint: ${next.text}`)
  }

  function resetBoard() {
    if (disabled || submitted) return
    setFoundWords({})
    setAnchor(null)
    setDragStart(null)
    setDragEnd(null)
    setWrongCells([])
    setAnnounce('Board reset.')
  }

  function handleSubmit() {
    if (foundCount === 0 || disabled || submitted) return
    const selections = Object.entries(foundWords).map(([wordId, sel]) => ({ wordId, ...sel }))
    onSubmit({
      response: { selections },
      interactionMetrics: {
        attemptsUsed: 1,
        hintsUsed: hintsRevealed,
        timeTakenSec: Math.max(0, Math.round((Date.now() - startedAt.current) / 1000)),
      },
    })
  }

  const cols = descriptor.grid[0]?.length ?? 0
  const gridStyle = useMemo(
    () => ({
      '--fw-cols': cols,
      gridTemplateColumns: `repeat(${cols}, var(--fw-cell-size, 40px))`,
    }),
    [cols]
  )

  return (
    <div className="find-word-activity" data-activity="find-word">
      <p className="find-word-sr-live" role="status" aria-live="polite">
        {announce}
      </p>

      {descriptor.prompt ? <p className="find-word-prompt">{descriptor.prompt}</p> : null}
      {descriptor.instructions ? (
        <p className="find-word-instructions">{descriptor.instructions}</p>
      ) : (
        <p className="find-word-instructions">
          Swipe across letters or tap the first and last letter of each hidden word.
        </p>
      )}

      <ul className="find-word-word-list">
        {descriptor.words.map((w) => (
          <li key={w.id} className={`find-word-chip${foundWords[w.id] ? ' found' : ''}`}>
            {foundWords[w.id] ? '✓ ' : ''}
            {w.label}
          </li>
        ))}
      </ul>

      <div className="find-word-grid-wrap">
        <div
          className="find-word-grid"
          style={gridStyle}
          onPointerDown={handleGridPointerDown}
          onPointerMove={handleGridPointerMove}
          onPointerUp={handleGridPointerUp}
          onPointerCancel={() => {
            setDragStart(null)
            setDragEnd(null)
          }}
        >
          {descriptor.grid.map((rowArr, rIdx) =>
            rowArr.map((letter, cIdx) => {
              const isAnchor = anchor?.row === rIdx && anchor?.col === cIdx
              const isFound = isInFoundPath(rIdx, cIdx)
              const isSelecting = previewCells.some((c) => c.row === rIdx && c.col === cIdx)
              const isWrong = wrongCells.some((c) => c.row === rIdx && c.col === cIdx)
              return (
                <button
                  key={`${rIdx}-${cIdx}`}
                  type="button"
                  data-row={rIdx}
                  data-col={cIdx}
                  className={[
                    'find-word-cell',
                    isAnchor ? 'selected' : '',
                    isSelecting ? 'selecting' : '',
                    isFound ? 'found-highlight' : '',
                    isWrong ? 'wrong' : '',
                    disabled || submitted ? 'disabled' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={disabled || submitted}
                  onClick={() => handleCellClick(rIdx, cIdx)}
                  aria-label={`Row ${rIdx + 1}, column ${cIdx + 1}: ${letter}`}
                >
                  {letter}
                </button>
              )
            })
          )}
        </div>
      </div>

      <div className="find-word-controls">
        {hints.length > 0 ? (
          <button
            type="button"
            className="find-word-hint-button"
            disabled={disabled || submitted || hintsRevealed >= hints.length}
            onClick={revealNextHint}
          >
            Hint{hintsRevealed > 0 ? ` (${hintsRevealed}/${hints.length})` : ''}
          </button>
        ) : null}
        {descriptor.allowRetry !== false ? (
          <button
            type="button"
            className="find-word-reset"
            disabled={disabled || submitted}
            onClick={resetBoard}
          >
            Reset
          </button>
        ) : null}
        <button
          type="button"
          className="find-word-submit"
          disabled={foundCount === 0 || disabled || submitted}
          onClick={handleSubmit}
        >
          {submitted ? 'Submitted' : `Submit (${foundCount}/${descriptor.words.length} found)`}
        </button>
      </div>

      {hintsRevealed > 0 ? (
        <ul className="find-word-hints">
          {hints.slice(0, hintsRevealed).map((hint) => (
            <li key={hint.id} className="find-word-hint">
              <span className="find-word-hint-level">Hint {hint.level}</span>
              {hint.text}
            </li>
          ))}
        </ul>
      ) : null}

      {submitted ? (
        <p className="find-word-instructions" role="status">
          Response captured — the server will score your selections.
        </p>
      ) : null}
    </div>
  )
}

export default FindWordActivity
