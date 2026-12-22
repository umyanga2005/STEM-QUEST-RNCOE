import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Navigate, useBlocker, useLocation, useNavigate } from 'react-router'
import tokenStorage from '../features/student/session/token-storage.js'
import choiceStorage from '../features/game-session/session/choice-storage.js'
import { useRoundStore } from '../features/game-session/round/round-store.js'
import { ROUND_PHASE, hasActiveSession } from '../features/game-session/round/round-lifecycle.js'
import {
  useStartSession,
  useStartRound,
  useSubmitRound,
  useFinishSession,
  useAbandonSession,
} from '../features/game-session/api/queries.js'
import { useStudentMe } from '../features/student/api/queries.js'
import { useMissionStreams, useMissionLevels } from '../features/mission/api/queries.js'
import { RoundActivity } from '../features/game-session/activity/activity-renderer.jsx'
import { useCountdown } from '../features/game-session/timer/use-countdown.js'
import { isExpiredSession } from '../features/mission/session-guard.js'
import StreamIcon, { STREAM_ASSETS, GAME_ASSETS } from './stream-icons.jsx'
import './student-game.css'

const MAX_HEARTS = 3

function formatDuration(totalMs) {
  if (!Number.isFinite(totalMs) || totalMs < 0) return '—'
  const totalSec = Math.round(totalMs / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

/* ─── Hearts display ─────────────────────────────────────────────────────
   heartsLost tracks wrong answers within this session (correctness === 0).
   The visual shows filled hearts for remaining and broken for lost ones.
   Hearts are reset whenever a new session starts (handlePlayAgain).
────────────────────────────────────────────────────────────────────────── */
function HeartsDisplay({ heartsLost, max = MAX_HEARTS }) {
  const remaining = Math.max(0, max - heartsLost)
  return (
    <div className="game-hud__hearts" aria-label={`${remaining} of ${max} lives remaining`}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={`heart ${i < remaining ? 'heart--alive' : 'heart--lost'}`}
          aria-hidden="true"
        >
          {i < remaining ? '❤️' : '🖤'}
        </span>
      ))}
    </div>
  )
}

export default function StudentGamePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const [token, setToken] = useState(() => tokenStorage.read())

  // ── Hearts state (Issue #4 fix + per-student extraHearts support) ────
  // Tracked client-side: a heart is lost when a round result has 0 correctness.
  const [heartsLost, setHeartsLost] = useState(0)
  const [sessionMaxHearts, setSessionMaxHearts] = useState(MAX_HEARTS)
  const [outOfLivesEnded, setOutOfLivesEnded] = useState(false)

  const round = useRoundStore()
  const startRequested = useRoundStore((s) => s.startRequested)
  const sessionStarted = useRoundStore((s) => s.sessionStarted)
  const submitRequested = useRoundStore((s) => s.submitRequested)
  const roundSubmitted = useRoundStore((s) => s.roundSubmitted)
  const next = useRoundStore((s) => s.next)
  const finishRequested = useRoundStore((s) => s.finishRequested)
  const finished = useRoundStore((s) => s.finished)
  const failed = useRoundStore((s) => s.failed)
  const reset = useRoundStore((s) => s.reset)

  const me = useStudentMe(token)

  const stateChoice = location.state?.streamId != null ? location.state : null
  const [choice] = useState(() => stateChoice ?? choiceStorage.read())

  useEffect(() => {
    if (choice) choiceStorage.write(choice)
  }, [choice])

  // BUG-023 fix: clear the persisted choice as soon as the session is
  // complete so that a page reload cannot silently resume the finished
  // level. handleBackToMission already calls clear() on explicit nav, but
  // this covers the case where the student refreshes on the results screen.
  useEffect(() => {
    if (round.phase === ROUND_PHASE.SESSION_COMPLETE) {
      choiceStorage.clear()
    }
  }, [round.phase])

  const streamsQuery = useMissionStreams(token)
  const levelsQuery = useMissionLevels(token, choice?.streamId)
  const startSession = useStartSession(token)
  const startRound = useStartRound(token)
  const submitRound = useSubmitRound(token)
  const finishSession = useFinishSession(token)
  const abandonSession = useAbandonSession(token)

  const stream = useMemo(
    () => streamsQuery.data?.streams.find((s) => Number(s.id) === Number(choice?.streamId)) ?? null,
    [streamsQuery.data, choice]
  )
  const level = useMemo(
    () => levelsQuery.data?.levels.find((l) => Number(l.id) === Number(choice?.levelId)) ?? null,
    [levelsQuery.data, choice]
  )

  const expired =
    isExpiredSession({ isError: me.isError, error: me.error }, token) ||
    isExpiredSession({ isError: startSession.isError, error: startSession.error }, token) ||
    isExpiredSession({ isError: submitRound.isError, error: submitRound.error }, token) ||
    isExpiredSession({ isError: finishSession.isError, error: finishSession.error }, token)

  useEffect(() => {
    if (expired) {
      tokenStorage.clear()
      choiceStorage.clear()
      setToken(null)
    }
  }, [expired])

  const runStart = useCallback(() => {
    if (!choice) return
    startRequested()
    startSession.mutate(
      { streamId: choice.streamId, levelId: choice.levelId },
      {
        onSuccess: (data) => {
          sessionStarted(data)
          if (!data.currentRound) {
            finishSession.mutate(
              { sessionId: data.session.id },
              { onSuccess: (f) => finished(f), onError: (err) => failed(err) }
            )
          }
        },
        onError: (err) => failed(err),
      }
    )
  }, [choice, startRequested, sessionStarted, startSession, finishSession, finished, failed])

  // ── Auto-start on mount ──────────────────────────────────────────────
  // The mutate() call is deferred a tick past mount: firing it synchronously
  // inside this effect races React 18/19 StrictMode's dev-only double-invoke
  // of useMutation's own subscribe effect — the request can bind to the
  // transient (soon-torn-down) observer instead of the final one, so
  // onSuccess/onError never fire even though the request itself succeeds.
  // Deferring lets StrictMode's mount→cleanup→mount settle first.
  const autoStartedRef = useRef(false)
  useEffect(() => {
    if (round.phase !== ROUND_PHASE.IDLE || !choice || autoStartedRef.current) return
    const timer = setTimeout(() => {
      if (autoStartedRef.current) return
      autoStartedRef.current = true
      runStart()
    }, 0)
    return () => clearTimeout(timer)
  }, [round.phase, choice, runStart])

  const currentExtraHearts = Number(round.currentRound?.accommodations?.extraHearts ?? 0)
  useEffect(() => {
    if (round.currentRound) {
      setSessionMaxHearts(MAX_HEARTS + Math.max(0, currentExtraHearts))
    }
  }, [round.currentRound, currentExtraHearts])

  // ── Deduct a heart when a round comes back with zero correctness ──────
  // Only fires once per result transition (ROUND_RESULT phase entrance).
  const lastResultRoundId = useRef(null)
  useEffect(() => {
    if (round.phase !== ROUND_PHASE.ROUND_RESULT) return
    if (!round.roundResult) return
    const rid = round.currentRound?.roundId ?? round.roundResult?.roundId
    if (rid && rid === lastResultRoundId.current) return // already counted
    lastResultRoundId.current = rid
    if (!round.roundResult.correct && (round.roundResult.correctnessFraction ?? 0) === 0) {
      setHeartsLost((prev) => Math.min(prev + 1, sessionMaxHearts))
    }
  }, [round.phase, round.roundResult, round.currentRound?.roundId, sessionMaxHearts])

  const handleSubmit = useCallback(
    ({ response, interactionMetrics }) => {
      const s = useRoundStore.getState()
      if (s.phase !== ROUND_PHASE.PLAYING || !s.currentRound) return
      submitRequested()
      submitRound.mutate(
        { sessionId: s.sessionId, roundId: s.currentRound.roundId, response, interactionMetrics },
        { onSuccess: (data) => roundSubmitted(data), onError: (err) => failed(err) }
      )
    },
    [submitRequested, submitRound, roundSubmitted, failed]
  )

  const outOfLives = heartsLost >= sessionMaxHearts

  const handleNext = useCallback(() => {
    const s = useRoundStore.getState()
    if (s.progress?.completed && !s.nextRound) {
      finishRequested()
      finishSession.mutate(
        { sessionId: s.sessionId },
        { onSuccess: (f) => finished(f), onError: (err) => failed(err) }
      )
    } else if (outOfLives) {
      if (s.sessionId) abandonSession.mutate({ sessionId: s.sessionId })
      choiceStorage.clear()
      setOutOfLivesEnded(true)
    } else {
      next()
    }
  }, [finishRequested, finishSession, finished, failed, next, outOfLives, abandonSession])

  // ── Play Again (Issue #3 fix) ─────────────────────────────────────────
  const handlePlayAgain = useCallback(() => {
    autoStartedRef.current = false
    lastResultRoundId.current = null
    submittedOnTimeoutRef.current = null
    startedRoundPingRef.current = null
    setHeartsLost(0)
    setSessionMaxHearts(MAX_HEARTS)
    setOutOfLivesEnded(false)
    reset()
  }, [reset])

  const handleBackToMission = useCallback(() => {
    choiceStorage.clear()
    reset()
    navigate('/student/mission')
  }, [navigate, reset])

  const untimed = Boolean(round.currentRound?.timer?.untimed)
  const allowedSeconds = round.currentRound?.timer?.allowedSeconds ?? 0
  const timer = useCountdown({
    allowedSeconds,
    running: round.phase === ROUND_PHASE.PLAYING && Boolean(round.currentRound) && !untimed,
    resetKey: round.currentRound?.roundId ?? null,
  })

  // Record authoritative round start timestamp when entering PLAYING on Round >= 2.
  const startedRoundPingRef = useRef(null)
  useEffect(() => {
    if (round.phase !== ROUND_PHASE.PLAYING || !round.currentRound || !round.sessionId) return
    const roundId = round.currentRound.roundId
    if ((round.currentRound.roundNumber ?? 1) <= 1) return
    if (startedRoundPingRef.current === roundId) return
    startedRoundPingRef.current = roundId
    startRound.mutate({ sessionId: round.sessionId, roundId })
  }, [round.phase, round.currentRound, round.sessionId, startRound])

  // Auto-submit once per round when countdown expires (BUG-010).
  const submittedOnTimeoutRef = useRef(null)
  const armedTimeoutRoundRef = useRef(null)
  useEffect(() => {
    if (round.phase !== ROUND_PHASE.PLAYING || !round.currentRound || untimed || allowedSeconds <= 0) {
      armedTimeoutRoundRef.current = null
      return
    }
    const roundId = round.currentRound.roundId
    if (armedTimeoutRoundRef.current !== roundId) {
      if (!timer.expired && timer.remaining > 0) {
        armedTimeoutRoundRef.current = roundId
      }
      return
    }
    if (timer.expired && submittedOnTimeoutRef.current !== roundId) {
      submittedOnTimeoutRef.current = roundId
      submitRequested()
      submitRound.mutate(
        {
          sessionId: round.sessionId,
          roundId,
          response: {},
          interactionMetrics: { timeTakenSec: allowedSeconds },
          timedOut: true,
        },
        { onSuccess: (data) => roundSubmitted(data), onError: (err) => failed(err) }
      )
    }
  }, [round.phase, round.currentRound, round.sessionId, untimed, allowedSeconds, timer.expired, timer.remaining, submitRequested, submitRound, roundSubmitted, failed])

  const blocker = useBlocker(() => hasActiveSession(round) && !outOfLivesEnded)

  // Best-effort: mark the session abandoned server-side before leaving.
  const handleLeaveMission = useCallback(() => {
    const sessionId = useRoundStore.getState().sessionId
    if (sessionId) abandonSession.mutate({ sessionId })
    submittedOnTimeoutRef.current = null
    startedRoundPingRef.current = null
    choiceStorage.clear()
    reset()
    if (blocker.state === 'blocked') blocker.proceed()
  }, [abandonSession, blocker, reset])

  if (!token) {
    return <Navigate to="/student/register" replace />
  }
  if (!choice) {
    return <Navigate to="/student/mission" replace />
  }

  const streamAsset = STREAM_ASSETS[stream?.slug] || {}

  return (
    <main className="game-page">
      <div className="game-glow" aria-hidden="true" />
      {GAME_ASSETS.gameHudLoop && !reduceMotion ? (
        <video
          className="game-bg-video"
          src={GAME_ASSETS.gameHudLoop}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
        />
      ) : null}

      <div className="game-shell">
        <header className="game-header">
          <div className="game-header__top">
            <span className="game-brand">STEM QUEST</span>
            {me.data?.student ? <span className="game-greeting">⚡ {me.data.student.name}</span> : null}
          </div>
          <div className="game-header__mission">
            <span className="game-stream-icon" aria-hidden="true">
              {streamAsset.logo ? (
                <img src={streamAsset.logo} alt="" style={{ width: 36, height: 36, objectFit: 'contain', borderRadius: '50%' }} />
              ) : streamAsset.bg ? (
                <img src={streamAsset.bg} alt="" style={{ width: 36, height: 36, objectFit: 'contain' }} />
              ) : stream ? (
                <StreamIcon slug={stream.slug} />
              ) : null}
            </span>
            <div className="game-header__titles">
              <span className="game-stream-name">{stream?.name ?? 'Mission'}</span>
              {level ? (
                <span className="game-level-name">
                  Level {level.number} · {level.name}
                </span>
              ) : null}
            </div>
          </div>
          {round.phase !== ROUND_PHASE.IDLE ? (
            <div className="game-hud">
              <div className="game-hud__progress" aria-live="polite">
                {round.currentRound ? (
                  <span>
                    🎯 Question {round.currentRound.progress.current} of {round.currentRound.progress.total}
                  </span>
                ) : round.progress ? (
                  <span>
                    {round.progress.current} of {round.progress.total} answered
                  </span>
                ) : null}
              </div>

              {/* ── Hearts (Issue #4 fix + extraHearts) ────────────── */}
              <HeartsDisplay heartsLost={heartsLost} max={sessionMaxHearts} />

              <div className="game-hud__score">
                🏆 Score <strong>{round.score?.sessionRunningTotal ?? 0}</strong>
              </div>
              <div
                className={`game-hud__timer game-hud__timer--${untimed ? 'untimed' : timer.tone}`}
                role="timer"
                aria-live="polite"
              >
                {untimed
                  ? '∞ Untimed'
                  : `⏱️ ${
                      round.phase === ROUND_PHASE.PLAYING
                        ? `${timer.remaining}s`
                        : round.currentRound
                          ? `${round.currentRound.timer.allowedSeconds}s`
                          : ''
                    }`}
              </div>
            </div>
          ) : null}
        </header>

        {round.phase === ROUND_PHASE.IDLE ? (
          <section className="game-stage">
            {round.error ? (
              <div className="game-error" role="alert">
                <p>We couldn't start your mission right now.</p>
                <p className="game-error__detail">
                  {round.error.code === 'GAME_INSUFFICIENT_POOL'
                    ? 'Not enough questions exist for this level yet. Please try another.'
                    : round.error.message}
                </p>
                <div className="game-actions">
                  <button type="button" className="game-button game-button--primary" onClick={runStart}>
                    Try again
                  </button>
                  <button type="button" className="game-button game-button--ghost" onClick={handleBackToMission}>
                    Back to mission
                  </button>
                </div>
              </div>
            ) : (
              <p className="game-status" role="status">
                Preparing your mission…
              </p>
            )}
          </section>
        ) : null}

        {round.phase === ROUND_PHASE.STARTING || round.phase === ROUND_PHASE.FINISHING ? (
          <section className="game-stage">
            <p className="game-status" role="status">
              {round.phase === ROUND_PHASE.FINISHING ? 'Wrapping up your mission…' : 'Starting your mission…'}
            </p>
          </section>
        ) : null}

        {round.phase === ROUND_PHASE.PLAYING && round.currentRound ? (
          <motion.section
            className="game-stage"
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          >
            <RoundActivity
              round={round.currentRound}
              disabled={false}
              reducedMotion={reduceMotion}
              onSubmit={handleSubmit}
            />
          </motion.section>
        ) : null}

        {round.phase === ROUND_PHASE.SUBMITTING && round.currentRound ? (
          <section className="game-stage">
            <div className="game-submitting" role="status">
              <p>Scoring your answer…</p>
            </div>
            <RoundActivity
              round={round.currentRound}
              disabled
              reducedMotion={reduceMotion}
              submitted
              onSubmit={() => {}}
            />
          </section>
        ) : null}

        {round.phase === ROUND_PHASE.ROUND_RESULT && !outOfLivesEnded ? (
          <RoundResultPanel round={round} onNext={handleNext} reduceMotion={reduceMotion} outOfLives={outOfLives} />
        ) : null}

        {outOfLivesEnded ? (
          <SessionCompletePanel
            finished={{
              sessionId: round.sessionId,
              sessionCode: round.sessionCode ?? '—',
              sessionScore: round.score?.sessionRunningTotal ?? 0,
              totalTimeMs: null,
              status: 'abandoned',
              result: 'out-of-lives',
              roundBreakdown: [],
            }}
            reduceMotion={reduceMotion}
            onPlayAgain={handlePlayAgain}
            onBackToMission={handleBackToMission}
          />
        ) : null}

        {round.phase === ROUND_PHASE.SESSION_COMPLETE && round.finished ? (
          <SessionCompletePanel
            finished={round.finished}
            reduceMotion={reduceMotion}
            onPlayAgain={handlePlayAgain}
            onBackToMission={handleBackToMission}
          />
        ) : null}

        {round.phase === ROUND_PHASE.SESSION_COMPLETE && round.error ? (
          <div className="game-error" role="alert">
            <p>{round.error.message}</p>
            <button type="button" className="game-button game-button--primary" onClick={handleBackToMission}>
              Back to mission
            </button>
          </div>
        ) : null}
      </div>

      {blocker.state === 'blocked' ? (
        <div className="game-guard" role="alertdialog" aria-modal="true" aria-labelledby="guard-title">
          <div className="game-guard__card">
            <h2 id="guard-title">Leave your mission?</h2>
            <p>You have an active mission in progress. Leaving now discards this session.</p>
            <div className="game-actions">
              <button type="button" className="game-button game-button--primary" onClick={() => blocker.reset()}>
                Stay
              </button>
              <button type="button" className="game-button game-button--ghost" onClick={handleLeaveMission}>
                Leave mission
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

/* ─── Confetti burst (Issue #6 fix) ──────────────────────────────────────
   CSS-driven particle burst for correct answers — no external libraries.
   Each piece gets a random landing offset + rotation via CSS custom
   properties; a single keyframe animation carries it out and down.
────────────────────────────────────────────────────────────────────────── */
const CONFETTI_COLORS = ['#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#a78bfa', '#2dd4bf']

function ConfettiBurst({ count = 28 }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5
        const distance = 80 + Math.random() * 120
        return {
          id: i,
          tx: Math.round(Math.cos(angle) * distance),
          ty: Math.round(Math.sin(angle) * distance * 0.6 - 60),
          rot: Math.round((Math.random() - 0.5) * 720),
          delay: Math.round(Math.random() * 150),
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          w: 5 + Math.round(Math.random() * 5),
        }
      }),
    [count]
  )
  return (
    <div className="game-confetti" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="game-confetti__piece"
          style={{
            '--tx': `${p.tx}px`,
            '--ty': `${p.ty}px`,
            '--rot': `${p.rot}deg`,
            '--delay': `${p.delay}ms`,
            '--piece-color': p.color,
            width: `${p.w}px`,
            height: `${Math.round(p.w * 0.6)}px`,
          }}
        />
      ))}
    </div>
  )
}

function RoundResultPanel({ round, onNext, reduceMotion, outOfLives = false }) {
  const isComplete = round.progress?.completed
  const fraction = round.roundResult?.correctnessFraction ?? 0
  const isCorrect = round.roundResult?.correct === true
  const isTimeout = round.feedback?.state === 'timeout'
  const isWrong = !round.roundResult?.correct && fraction === 0
  const label = isCorrect ? 'Correct' : fraction > 0 ? 'Partly correct' : isTimeout ? 'Time is up' : 'Not quite'
  const badge = label === 'Correct' ? 'pass' : label === 'Partly correct' ? 'partial' : 'fail'
  const celebrate = isCorrect && !reduceMotion
  const shake = isWrong && !reduceMotion
  const answerSummary = round.roundResult?.solutionSummary ?? round.roundResult?.correctAnswerSummary ?? null
  return (
    <motion.section
      className={`game-stage game-result${shake ? ' game-result--shake' : ''}`}
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
    >
      {celebrate ? <ConfettiBurst /> : null}
      <div className={`game-result__badge game-result__badge--${badge}${celebrate ? ' game-result__badge--pop' : ''}`}>
        {label}
      </div>
      {outOfLives ? (
        <p className="game-result__guidance" role="alert">
          All lives used — view your session summary to try again.
        </p>
      ) : null}
      <div className="game-result__scores">
        <p>
          Points earned: <strong>{round.roundResult?.pointsEarned ?? 0}</strong>
        </p>
        <p>
          Running total: <strong>{round.score?.sessionRunningTotal ?? 0}</strong> /{' '}
          {round.score?.maxSessionScore ?? Math.max(100, (round.progress?.total ?? 3) * 100)}
        </p>
      </div>
      {round.feedback ? (
        <div className="game-result__feedback">
          <h3>{round.feedback.title}</h3>
          {round.feedback.message ? <p>{round.feedback.message}</p> : null}
          {round.feedback.explanation ? <p className="game-result__explain">{round.feedback.explanation}</p> : null}
          {round.feedback.guidance ? <p className="game-result__guidance">{round.feedback.guidance}</p> : null}
        </div>
      ) : null}
      {answerSummary && (answerSummary.explanation || (Array.isArray(answerSummary.items) && answerSummary.items.length > 0)) ? (
        <div className="game-result__answer-summary">
          <h4>Correct Answer</h4>
          {answerSummary.explanation ? <p className="game-result__answer-explain">{answerSummary.explanation}</p> : null}
          {Array.isArray(answerSummary.items) && answerSummary.items.length > 0 ? (
            <ul className="game-result__answer-list">
              {answerSummary.items.map((item, idx) => {
                if (typeof item === 'string') {
                  return (
                    <li key={`item-${idx}`}>
                      <span className="game-result__answer-val">{item}</span>
                    </li>
                  )
                }
                return (
                  <li key={`${item?.label ?? 'item'}-${idx}`}>
                    {item?.label ? <span className="game-result__answer-label">{item.label}</span> : null}
                    <span className="game-result__answer-val">{item?.answer ?? ''}</span>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
      <div className="game-actions">
        <button type="button" className="game-button game-button--primary" onClick={onNext}>
          {isComplete || outOfLives ? 'See results' : 'Next question'}
        </button>
      </div>
    </motion.section>
  )
}

function SessionCompletePanel({ finished, reduceMotion, onPlayAgain, onBackToMission }) {
  const passed = finished.result === 'passed'
  const ranOut = finished.result === 'out-of-lives'
  const bgImage = passed ? GAME_ASSETS.victoryBg : GAME_ASSETS.gameOverBg

  return (
    <motion.section
      className="game-stage game-complete"
      style={{
        backgroundImage: `linear-gradient(rgba(15, 22, 41, 0.85), rgba(15, 22, 41, 0.95)), url(${bgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      <div className={`game-complete__seal game-complete__seal--${passed ? 'pass' : 'attempt'}`} aria-hidden="true">
        {passed ? '🏆' : ranOut ? '💔' : '💪'}
      </div>
      <h2 className="game-complete__title">
        {passed ? 'MISSION VICTORY!' : ranOut ? 'OUT OF LIVES!' : 'GREAT EFFORT!'}
      </h2>
      <p className="game-complete__score">
        Final Score: <strong>{finished.sessionScore}</strong> /{' '}
        {finished.maxSessionScore ?? (finished.roundBreakdown?.length > 0 ? finished.roundBreakdown.length * 100 : 300)}
      </p>
      <dl className="game-complete__meta">
        <div>
          <dt>Session code</dt>
          <dd>{finished.sessionCode}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatDuration(finished.totalTimeMs)}</dd>
        </div>
      </dl>
      <ul className="game-breakdown">
        {finished.roundBreakdown.map((r) => (
          <li key={r.roundNumber}>
            <span>
              Round {r.roundNumber} — {r.pointsEarned} pts
            </span>
            <span className="game-breakdown__meta">
              {r.attempts} attempt{r.attempts === 1 ? '' : 's'} · {r.hintsUsed} hint{r.hintsUsed === 1 ? '' : 's'}
              {r.overtimeSeconds > 0 ? ` · ${r.overtimeSeconds}s overtime` : ''}
            </span>
          </li>
        ))}
      </ul>
      <div className="game-actions">
        <button type="button" className="game-button game-button--primary" onClick={onPlayAgain}>
          Play again
        </button>
        <button type="button" className="game-button game-button--ghost" onClick={onBackToMission}>
          Back to mission
        </button>
      </div>
    </motion.section>
  )
}

export { RoundResultPanel, SessionCompletePanel }
