/**
 * Game Session — display-only countdown timer (Task 5.3).
 *
 * The timer is UX ONLY: backend timestamps decide overtime and scoring
 * (D-023/D-027). This hook never submits, never scores, and never derives
 * correctness — it only counts down from the descriptor's UX `timer` config
 * and reports a tone so the page can style/announce warning and critical
 * states. On expiry the student may still answer and submit; the server
 * applies the overtime penalty from its own clock.
 *
 * Pure of DOM side effects except the interval (browser-only); on a server
 * render (SSR) it reports the initial allowed seconds.
 */

import { useEffect, useState } from 'react'

const CRITICAL_SECONDS = 5
const WARNING_SECONDS = 15
const WARNING_FRACTION = 0.25

export function useCountdown({ allowedSeconds = 0, running = true, resetKey = null }) {
  const initial = Math.max(0, Number(allowedSeconds) || 0)
  const [state, setState] = useState({
    key: resetKey,
    total: initial,
    wasRunning: running,
    value: initial,
  })

  // Keep remaining synchronized before passive effects run whenever the round,
  // allowedSeconds, or running→true transition occurs so `expired` is never
  // emitted with a stale 0 from a previous/idle phase.
  if (
    state.key !== resetKey ||
    state.total !== initial ||
    (running && !state.wasRunning)
  ) {
    setState({
      key: resetKey,
      total: initial,
      wasRunning: running,
      value: initial,
    })
  }

  useEffect(() => {
    const total = Math.max(0, Number(allowedSeconds) || 0)
    setState({ key: resetKey, total, wasRunning: running, value: total })
    if (!running || total <= 0) return
    const deadline = Date.now() + total * 1000
    const id = setInterval(() => {
      setState({
        key: resetKey,
        total,
        wasRunning: true,
        value: Math.max(0, Math.ceil((deadline - Date.now()) / 1000)),
      })
    }, 500)
    return () => clearInterval(id)
  }, [allowedSeconds, running, resetKey])

  const needsReset =
    state.key !== resetKey || state.total !== initial || (running && !state.wasRunning)
  const remaining = needsReset ? initial : state.value
  const fraction = initial > 0 ? remaining / initial : 0
  const tone =
    !running
      ? 'ok'
      : remaining <= CRITICAL_SECONDS
        ? 'critical'
        : remaining <= WARNING_SECONDS || fraction <= WARNING_FRACTION
          ? 'warning'
          : 'ok'

  return {
    remaining,
    fraction,
    tone,
    expired: running && initial > 0 && remaining <= 0,
  }
}

export default useCountdown