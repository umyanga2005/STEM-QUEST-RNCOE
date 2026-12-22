/**
 * Activity Engine — equation-balance plugin (v2.1).
 *
 * Implements the 7-method plugin contract for `equation-balance` against
 * schemas/activities/equation-balance/.
 */

import { applySemanticRules, createSemanticRule } from '../../validation/semantic/index.js'
import { engineError } from '../../errors/index.js'
import {
  validateEquationBalanceAnswer,
  scoreEquationCoefficients,
} from './equation-balance-controller.js'

const semanticRules = [
  createSemanticRule('equation-balance.term-ids-unique', (payload) => {
    const ids = (payload.terms ?? []).map((t) => t.id)
    return new Set(ids).size === ids.length
      ? true
      : { message: 'term ids must be unique', path: '/terms' }
  }),
  createSemanticRule('equation-balance.both-sides-present', (payload) => {
    const terms = payload.terms ?? []
    const hasLeft = terms.some((t) => t.side === 'left')
    const hasRight = terms.some((t) => t.side === 'right')
    return hasLeft && hasRight
      ? true
      : { message: 'equation must include both left-side and right-side terms', path: '/terms' }
  }),
  createSemanticRule('equation-balance.coefficient-bounds-ordered', (payload) => {
    const minC = Number.isInteger(payload.minCoefficient) ? payload.minCoefficient : 1
    const maxC = Number.isInteger(payload.maxCoefficient) ? payload.maxCoefficient : 10
    return minC < maxC
      ? true
      : { message: 'minCoefficient must be smaller than maxCoefficient', path: '/minCoefficient' }
  }),
]

export const equationBalancePlugin = {
  type: 'equation-balance',
  name: 'Equation Balance',
  version: '1.0.0',
  schemaVersion: '1.0',

  /** Client-safe render descriptor. Never reads `correctAnswer`. */
  render(ctx) {
    const question = ctx.question ?? {}
    const payload = question.payload ?? {}
    const terms = Array.isArray(payload.terms) ? payload.terms : []
    const minCoefficient = Number.isInteger(payload.minCoefficient) ? payload.minCoefficient : 1
    const maxCoefficient = Number.isInteger(payload.maxCoefficient) ? payload.maxCoefficient : 10

    return Object.freeze({
      kind: 'equation-balance',
      prompt: typeof question.prompt === 'string' ? question.prompt : '',
      instructions: typeof question.instructions === 'string' ? question.instructions : '',
      mode: payload.mode === 'algebra' ? 'algebra' : 'chemistry',
      equationTitle: typeof payload.equationTitle === 'string' ? payload.equationTitle : 'Balance the Equation',
      minCoefficient,
      maxCoefficient,
      terms: Object.freeze(
        terms.map((t) =>
          Object.freeze({
            id: t.id,
            side: t.side === 'right' ? 'right' : 'left',
            formula: String(t.formula ?? ''),
            ...(typeof t.unitWeight === 'number' ? { unitWeight: t.unitWeight } : {}),
            ...(t.atoms && typeof t.atoms === 'object' ? { atoms: Object.freeze({ ...t.atoms }) } : {}),
          })
        )
      ),
      allowRetry: payload.allowRetry !== false,
    })
  },

  validatePayload(payload) {
    return applySemanticRules(semanticRules, payload)
  },

  validateAnswer({ submission, payload, correctAnswer }) {
    const integrity = validateEquationBalanceAnswer(payload, correctAnswer)
    if (integrity.length > 0) {
      throw engineError.payloadSemanticInvalid('equation-balance', integrity)
    }

    const response = submission.response ?? {}
    const rawCoefficients = response.coefficients
    if (!Array.isArray(rawCoefficients)) {
      throw engineError.answerInvalid('equation-balance', '`response.coefficients` must be an array')
    }

    const termIds = new Set((payload.terms ?? []).map((t) => t.id))
    const seen = new Set()

    for (const entry of rawCoefficients) {
      if (!entry || typeof entry.termId !== 'string' || !Number.isInteger(entry.value)) {
        throw engineError.answerInvalid(
          'equation-balance',
          '`response.coefficients` must contain `{ termId, value }` integer pairs'
        )
      }
      if (!termIds.has(entry.termId)) {
        throw engineError.answerInvalid('equation-balance', `unknown term id "${entry.termId}"`)
      }
      if (seen.has(entry.termId)) {
        throw engineError.answerInvalid('equation-balance', `term "${entry.termId}" submitted more than once`)
      }
      seen.add(entry.termId)
    }

    const { total, correctCount, results } = scoreEquationCoefficients(payload, correctAnswer, rawCoefficients)
    return {
      correct: correctCount === total && total > 0,
      detail: Object.freeze({ total, correctCount, terms: results }),
    }
  },

  scoringInputs(ctx, validation) {
    const detail = validation.detail
    const total = detail?.total ?? 0
    const correctCount = detail?.correctCount ?? 0
    const metrics = ctx.submission?.interactionMetrics ?? {}
    return {
      correctnessFraction: total > 0 ? correctCount / total : 0,
      scorableUnits: total,
      correctUnits: correctCount,
      attemptsUsed: metrics.attemptsUsed ?? 0,
      hintsUsed: metrics.hintsUsed ?? 0,
      interactionMetrics: metrics,
      evidence: detail?.terms ?? null,
    }
  },

  buildHints(question) {
    const hints = Array.isArray(question?.hints) ? question.hints : []
    return hints.map((hint, index) => ({
      id: `hint-${index + 1}`,
      level: typeof hint.level === 'number' && hint.level >= 1 ? hint.level : index + 1,
      text: typeof hint.text === 'string' ? hint.text : '',
    }))
  },

  feedback(ctx, validation, state) {
    const total = validation.detail?.total ?? 1
    const correctCount = validation.detail?.correctCount ?? 0
    const fraction = total > 0 ? correctCount / total : 0

    if (ctx.submission?.state === 'timeout' || state === 'timeout') {
      return {
        state: 'timeout',
        title: 'Time is up',
        message: 'The clock ran out before the equation was balanced.',
        explanation: 'Balancing requires matching every quantity across both sides.',
        guidance: 'Start by balancing the term that appears only once on each side.',
      }
    }
    if (fraction === 1) {
      return {
        state: state ?? 'correct',
        title: 'Equation balanced',
        message: 'Both sides of the equation are completely balanced.',
        explanation: 'Every coefficient preserves conservation across the left and right sides.',
        guidance: 'Excellent precision — continue to the next challenge.',
      }
    }
    if (fraction > 0) {
      return {
        state: state ?? 'partial',
        title: 'Almost balanced',
        message: `${correctCount} of ${total} coefficients are already in place.`,
        explanation: 'Check the atom counts or totals on the unbalanced side.',
        guidance: 'Adjust one coefficient at a time and re-check the balance ledger.',
      }
    }
    return {
      state: state ?? 'incorrect',
      title: 'Not balanced yet',
      message: 'The left and right sides do not match yet.',
      explanation: 'At least one element or numeric quantity differs between sides.',
      guidance: 'Try doubling the limiting side and recounting both sides carefully.',
    }
  },

  availableOn(ctx) {
    const flags = ctx.featureFlags ?? {}
    if (flags['equation-balance'] === false) return false
    return true
  },
}

export function registerEquationBalance(engine) {
  return engine.register(equationBalancePlugin)
}

export default equationBalancePlugin
