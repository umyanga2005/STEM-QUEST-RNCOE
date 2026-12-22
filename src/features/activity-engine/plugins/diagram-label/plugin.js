/**
 * Activity Engine — diagram-label plugin (v2.1).
 *
 * Implements the 7-method plugin contract for the `diagram-label` activity
 * type against schemas/activities/diagram-label/.
 */

import { applySemanticRules, createSemanticRule } from '../../validation/semantic/index.js'
import { engineError } from '../../errors/index.js'
import { validateDiagramLabelAnswer, scoreDiagramPlacements } from './diagram-label-controller.js'

const semanticRules = [
  createSemanticRule('diagram-label.hotspot-ids-unique', (payload) => {
    const ids = (payload.hotspots ?? []).map((h) => h.id)
    return new Set(ids).size === ids.length
      ? true
      : { message: 'hotspot ids must be unique', path: '/hotspots' }
  }),
  createSemanticRule('diagram-label.label-ids-unique', (payload) => {
    const ids = (payload.labels ?? []).map((l) => l.id)
    return new Set(ids).size === ids.length
      ? true
      : { message: 'label ids must be unique', path: '/labels' }
  }),
  createSemanticRule('diagram-label.labels-cover-hotspots', (payload) => {
    const hsCount = (payload.hotspots ?? []).length
    const lblCount = (payload.labels ?? []).length
    return lblCount >= hsCount
      ? true
      : { message: 'labels count must be at least equal to hotspots count', path: '/labels' }
  }),
]

export const diagramLabelPlugin = {
  type: 'diagram-label',
  name: 'Diagram Label',
  version: '1.0.0',
  schemaVersion: '1.0',

  /** Client-safe render descriptor. Never reads `correctAnswer`. */
  render(ctx) {
    const question = ctx.question ?? {}
    const payload = question.payload ?? {}
    const hotspots = Array.isArray(payload.hotspots) ? payload.hotspots : []
    const labels = Array.isArray(payload.labels) ? payload.labels : []

    return Object.freeze({
      kind: 'diagram-label',
      prompt: typeof question.prompt === 'string' ? question.prompt : '',
      instructions: typeof question.instructions === 'string' ? question.instructions : '',
      diagramId: typeof payload.diagramId === 'string' ? payload.diagramId : 'custom-blueprint',
      diagramTitle: typeof payload.diagramTitle === 'string' ? payload.diagramTitle : 'STEM Diagram',
      hotspots: Object.freeze(
        hotspots.map((h) =>
          Object.freeze({
            id: h.id,
            x: Number(h.x),
            y: Number(h.y),
            clue: typeof h.clue === 'string' ? h.clue : '',
          })
        )
      ),
      labels: Object.freeze(labels.map((l) => Object.freeze({ id: l.id, text: l.text }))),
      allowRetry: payload.allowRetry !== false,
    })
  },

  validatePayload(payload) {
    return applySemanticRules(semanticRules, payload)
  },

  validateAnswer({ submission, payload, correctAnswer }) {
    const integrity = validateDiagramLabelAnswer(payload, correctAnswer)
    if (integrity.length > 0) {
      throw engineError.payloadSemanticInvalid('diagram-label', integrity)
    }

    const response = submission.response ?? {}
    const rawPlacements = response.placements
    if (!Array.isArray(rawPlacements)) {
      throw engineError.answerInvalid('diagram-label', '`response.placements` must be an array')
    }

    const hotspotIds = new Set((payload.hotspots ?? []).map((h) => h.id))
    const labelIds = new Set((payload.labels ?? []).map((l) => l.id))
    const seenHotspots = new Set()

    for (const p of rawPlacements) {
      if (!p || typeof p.hotspotId !== 'string' || typeof p.labelId !== 'string') {
        throw engineError.answerInvalid(
          'diagram-label',
          '`response.placements` must contain `{ hotspotId, labelId }` string pairs'
        )
      }
      if (!hotspotIds.has(p.hotspotId)) {
        throw engineError.answerInvalid('diagram-label', `unknown hotspot id "${p.hotspotId}"`)
      }
      if (!labelIds.has(p.labelId)) {
        throw engineError.answerInvalid('diagram-label', `unknown label id "${p.labelId}"`)
      }
      if (seenHotspots.has(p.hotspotId)) {
        throw engineError.answerInvalid('diagram-label', `hotspot "${p.hotspotId}" submitted more than once`)
      }
      seenHotspots.add(p.hotspotId)
    }

    const { total, correctCount, results } = scoreDiagramPlacements(payload, correctAnswer, rawPlacements)
    return {
      correct: correctCount === total && total > 0,
      detail: Object.freeze({ total, correctCount, hotspots: results }),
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
      evidence: detail?.hotspots ?? null,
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
        message: 'The clock ran out before all diagram pins were labeled.',
        explanation: 'Inspecting each component and its role carefully takes focus.',
        guidance: 'Start with the landmark structures you recognize first, then deduce the rest.',
      }
    }
    if (fraction === 1) {
      return {
        state: state ?? 'correct',
        title: 'Diagram labeled accurately',
        message: 'Every pin on the STEM schematic is labeled correctly.',
        explanation: 'Each structure aligns with its scientific role in the diagram.',
        guidance: 'Great spatial reasoning — move on to the next challenge.',
      }
    }
    if (fraction > 0) {
      return {
        state: state ?? 'partial',
        title: 'Almost there',
        message: `${correctCount} of ${total} diagram pins were labeled correctly.`,
        explanation: 'Some labels matched their structures, while others need another look.',
        guidance: 'Check the structural clues near each numbered pin.',
      }
    }
    return {
      state: state ?? 'incorrect',
      title: 'Not quite',
      message: 'None of the diagram labels matched their pins yet.',
      explanation: 'Match each label to the visual feature located at that numbered marker.',
      guidance: 'Look closely at how each part connects inside the system.',
    }
  },

  availableOn(ctx) {
    const flags = ctx.featureFlags ?? {}
    if (flags['diagram-label'] === false) return false
    return true
  },
}

export function registerDiagramLabel(engine) {
  return engine.register(diagramLabelPlugin)
}

export default diagramLabelPlugin
