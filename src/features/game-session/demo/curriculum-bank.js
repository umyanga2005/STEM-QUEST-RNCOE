/**
 * Game Session — Expanded Curriculum Question Bank (v2.0.0).
 *
 * Loads curated, schema-validated questions from `scripts/content-bank/content/*.mjs`
 * across all 4 STEM streams × 5 levels × 10 active activity types (skipping retired
 * `image-interaction`) plus additional multi-level `find-word` puzzles so every
 * stream & level has rich, diverse rounds in demo/hybrid mode.
 *
 * Kept separate from `demoQuestions()` in `seed-data.js` so unit tests that assert
 * the canonical 6-question Science Level 1 fixture keep exact determinism.
 */

import scienceL1 from '../../../../scripts/content-bank/content/science-l1.mjs'
import scienceL2 from '../../../../scripts/content-bank/content/science-l2.mjs'
import scienceL3 from '../../../../scripts/content-bank/content/science-l3.mjs'
import scienceL4 from '../../../../scripts/content-bank/content/science-l4.mjs'
import scienceL5 from '../../../../scripts/content-bank/content/science-l5.mjs'

import technologyL1 from '../../../../scripts/content-bank/content/technology-l1.mjs'
import technologyL2 from '../../../../scripts/content-bank/content/technology-l2.mjs'
import technologyL3 from '../../../../scripts/content-bank/content/technology-l3.mjs'
import technologyL4 from '../../../../scripts/content-bank/content/technology-l4.mjs'
import technologyL5 from '../../../../scripts/content-bank/content/technology-l5.mjs'

import engineeringL1 from '../../../../scripts/content-bank/content/engineering-l1.mjs'
import engineeringL2 from '../../../../scripts/content-bank/content/engineering-l2.mjs'
import engineeringL3 from '../../../../scripts/content-bank/content/engineering-l3.mjs'
import engineeringL4 from '../../../../scripts/content-bank/content/engineering-l4.mjs'
import engineeringL5 from '../../../../scripts/content-bank/content/engineering-l5.mjs'

import mathematicsL1 from '../../../../scripts/content-bank/content/mathematics-l1.mjs'
import mathematicsL2 from '../../../../scripts/content-bank/content/mathematics-l2.mjs'
import mathematicsL3 from '../../../../scripts/content-bank/content/mathematics-l3.mjs'
import mathematicsL4 from '../../../../scripts/content-bank/content/mathematics-l4.mjs'
import mathematicsL5 from '../../../../scripts/content-bank/content/mathematics-l5.mjs'

const STREAM_ID_BY_SLUG = Object.freeze({
  science: 1,
  technology: 2,
  engineering: 3,
  mathematics: 4,
})

const ACTIVITY_TYPE_ID_BY_SLUG = Object.freeze({
  'drag-drop': 1,
  matching: 2,
  ordering: 3,
  sorting: 4,
  'fill-complete': 5,
  pattern: 7,
  memory: 8,
  'scenario-challenge': 9,
  'number-logic': 10,
  'find-word': 11,
})

const DEFAULT_INSTRUCTIONS = Object.freeze({
  'drag-drop': 'Drag or tap each item into the matching zone.',
  matching: 'Pair each item on the left with its match on the right.',
  ordering: 'Place the items into the correct sequence from first to last.',
  sorting: 'Sort every card into the correct category bucket.',
  'fill-complete': 'Complete every blank with the accurate STEM answer.',
  pattern: 'Study the sequence and supply the missing or next element.',
  memory: 'Memorize the revealed cards, then match every related group.',
  'scenario-challenge': 'Analyze the challenge and choose the best step-by-step decisions.',
  'number-logic': 'Compute the answer using STEM reasoning and enter your result.',
  'find-word': 'Tap or swipe from the first letter to the last letter of each hidden word.',
})

const RAW_MODULES = [
  scienceL1,
  scienceL2,
  scienceL3,
  scienceL4,
  scienceL5,
  technologyL1,
  technologyL2,
  technologyL3,
  technologyL4,
  technologyL5,
  engineeringL1,
  engineeringL2,
  engineeringL3,
  engineeringL4,
  engineeringL5,
  mathematicsL1,
  mathematicsL2,
  mathematicsL3,
  mathematicsL4,
  mathematicsL5,
]

let cachedQuestions = null

export function demoCurriculumQuestions() {
  if (cachedQuestions) return cachedQuestions

  const out = []
  let nextId = 1000

  for (const mod of RAW_MODULES) {
    if (!Array.isArray(mod)) continue
    for (const raw of mod) {
      if (!raw || raw.activityType === 'image-interaction') continue
      const streamId = STREAM_ID_BY_SLUG[raw.stream]
      const activityTypeId = ACTIVITY_TYPE_ID_BY_SLUG[raw.activityType]
      const levelNum = Number(raw.level)
      if (!streamId || !activityTypeId || !Number.isInteger(levelNum) || levelNum < 1 || levelNum > 5) {
        continue
      }
      const levelId = (streamId - 1) * 5 + levelNum
      out.push({
        id: nextId++,
        streamId,
        levelId,
        activityTypeId,
        activityType: raw.activityType,
        prompt: raw.prompt,
        instructions: raw.instructions ?? DEFAULT_INSTRUCTIONS[raw.activityType] ?? null,
        explanation: raw.explanation ?? null,
        payload: raw.payload,
        correctAnswer: raw.correctAnswer,
        hints: Array.isArray(raw.hints) ? raw.hints : [],
        basePoints: raw.basePoints ?? 100,
        timerOverrideSeconds: raw.timerOverrideSeconds ?? null,
        difficulty: Number(raw.difficulty) || 1,
        gradeMin: Number(raw.gradeMin) || 6,
        gradeMax: Number(raw.gradeMax) || 11,
        status: 'published',
      })
    }
  }

  cachedQuestions = out
  return out
}

export default { demoCurriculumQuestions }
