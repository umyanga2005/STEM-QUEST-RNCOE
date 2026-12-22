/**
 * Shared Quiz Profile & Special-Needs Accommodation Schema (v2.0.0).
 *
 * Used by StudentRepository, GameSessionService, and the Admin Console
 * Student Management UI so special-needs accommodations and activity filters
 * are normalized consistently everywhere.
 */

export const ALL_ACTIVITY_TYPE_SLUGS = Object.freeze([
  'drag-drop',
  'matching',
  'ordering',
  'sorting',
  'fill-complete',
  'find-word',
  'diagram-label',
  'equation-balance',
  'pattern',
  'memory',
  'scenario-challenge',
  'number-logic',
])

export const QUIZ_PROFILE_PRESETS = Object.freeze({
  standard: {
    label: 'Standard',
    description: 'Default exhibition rules across all 12 activity types.',
    patch: {
      allowedActivityTypes: null,
      difficultyOverride: null,
      gradeOverride: null,
      extraTimeSeconds: 0,
      extraHearts: 0,
      untimed: false,
      preset: 'standard',
    },
  },
  'visual-touch': {
    label: 'Visual & Touch Friendly',
    description: 'Focuses on tap/drag visual puzzles, avoids rapid typing & memory pressure, +45s time.',
    patch: {
      allowedActivityTypes: ['drag-drop', 'matching', 'sorting', 'ordering', 'pattern', 'find-word', 'diagram-label'],
      difficultyOverride: 1,
      extraTimeSeconds: 45,
      extraHearts: 2,
      untimed: false,
      preset: 'visual-touch',
    },
  },
  'extended-time': {
    label: 'Extended Time & Support',
    description: 'Untimed mode with 2 extra hearts across all activity types.',
    patch: {
      allowedActivityTypes: null,
      difficultyOverride: null,
      extraTimeSeconds: 60,
      extraHearts: 2,
      untimed: true,
      preset: 'extended-time',
    },
  },
})

export function defaultQuizProfile() {
  return {
    allowedActivityTypes: null,
    difficultyOverride: null,
    gradeOverride: null,
    extraTimeSeconds: 0,
    extraHearts: 0,
    untimed: false,
    accommodationNotes: '',
    preset: 'standard',
  }
}

export function normalizeQuizProfile(raw) {
  const base = defaultQuizProfile()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base

  let allowedActivityTypes = null
  if (Array.isArray(raw.allowedActivityTypes) && raw.allowedActivityTypes.length > 0) {
    const valid = [...new Set(raw.allowedActivityTypes.filter((s) => ALL_ACTIVITY_TYPE_SLUGS.includes(s)))]
    if (valid.length > 0 && valid.length < ALL_ACTIVITY_TYPE_SLUGS.length) {
      allowedActivityTypes = valid
    }
  }

  let difficultyOverride = null
  if (raw.difficultyOverride !== null && raw.difficultyOverride !== undefined && raw.difficultyOverride !== '') {
    const d = Number(raw.difficultyOverride)
    if (Number.isInteger(d) && d >= 1 && d <= 5) difficultyOverride = d
  }

  let gradeOverride = null
  if (raw.gradeOverride !== null && raw.gradeOverride !== undefined && raw.gradeOverride !== '') {
    const g = Number(raw.gradeOverride)
    if (Number.isInteger(g) && g >= 6 && g <= 11) gradeOverride = g
  }

  const rawTime = Number(raw.extraTimeSeconds)
  const extraTimeSeconds = Number.isFinite(rawTime) ? Math.max(0, Math.min(300, Math.round(rawTime))) : 0

  const rawHearts = Number(raw.extraHearts)
  const extraHearts = Number.isFinite(rawHearts) ? Math.max(0, Math.min(5, Math.round(rawHearts))) : 0

  const untimed = raw.untimed === true

  const accommodationNotes = typeof raw.accommodationNotes === 'string'
    ? raw.accommodationNotes.trim().slice(0, 280)
    : ''

  const preset = typeof raw.preset === 'string' && raw.preset.trim()
    ? raw.preset.trim().slice(0, 40)
    : 'custom'

  return {
    allowedActivityTypes,
    difficultyOverride,
    gradeOverride,
    extraTimeSeconds,
    extraHearts,
    untimed,
    accommodationNotes,
    preset,
  }
}

export default {
  ALL_ACTIVITY_TYPE_SLUGS,
  QUIZ_PROFILE_PRESETS,
  defaultQuizProfile,
  normalizeQuizProfile,
}
