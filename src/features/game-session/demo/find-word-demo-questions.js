/**
 * Game Session — find-word demo questions (v2.0.0).
 *
 * Server-side letter-grid word search puzzles across all four STEM streams.
 * Placements never reach the client descriptor.
 */

const FIND_WORD_ACTIVITY_TYPE_ID = 11

function findWordQuestion(
  id,
  {
    prompt,
    instructions = 'Tap or swipe from the first letter to the last letter of each hidden STEM word.',
    grid,
    words,
    placements,
    hints = [],
    explanation = null,
    streamId = 1,
    levelId = 1,
    difficulty = 1,
    gradeMin = 6,
    gradeMax = 11,
    basePoints = 100,
  }
) {
  return {
    id,
    streamId,
    levelId,
    activityTypeId: FIND_WORD_ACTIVITY_TYPE_ID,
    activityType: 'find-word',
    prompt,
    instructions,
    explanation,
    payload: {
      schemaVersion: '1.0',
      grid,
      words,
      allowRetry: true,
    },
    correctAnswer: { placements },
    hints,
    basePoints,
    timerOverrideSeconds: null,
    difficulty,
    gradeMin,
    gradeMax,
    status: 'published',
  }
}

export function demoFindWordQuestions() {
  return [
    findWordQuestion(901, {
      streamId: 1,
      levelId: 1,
      prompt: 'Find the 3 foundational science terms hidden in the grid: ATOM, CELL, ENERGY.',
      explanation: 'Atoms form matter, cells form living organisms, and energy drives physical change.',
      grid: [
        ['A', 'T', 'O', 'M', 'X', 'P'],
        ['K', 'R', 'B', 'Q', 'V', 'D'],
        ['J', 'C', 'E', 'L', 'L', 'N'],
        ['W', 'S', 'I', 'H', 'U', 'T'],
        ['F', 'G', 'Z', 'Y', 'P', 'M'],
        ['E', 'N', 'E', 'R', 'G', 'Y'],
      ],
      words: [
        { id: 'w1', label: 'ATOM' },
        { id: 'w2', label: 'CELL' },
        { id: 'w3', label: 'ENERGY' },
      ],
      placements: [
        { wordId: 'w1', startRow: 0, startCol: 0, endRow: 0, endCol: 3 },
        { wordId: 'w2', startRow: 2, startCol: 1, endRow: 2, endCol: 4 },
        { wordId: 'w3', startRow: 5, startCol: 0, endRow: 5, endCol: 5 },
      ],
      hints: [{ level: 1, text: 'Scan rows 1, 3, and 6 left-to-right.' }],
    }),
    findWordQuestion(902, {
      streamId: 1,
      levelId: 2,
      difficulty: 2,
      prompt: 'Locate the 3 physics & Earth vocabulary words: SOLAR, MAGNET, FORCE.',
      explanation: 'Solar energy, magnetic attraction, and physical forces govern motion and power.',
      grid: [
        ['M', 'S', 'O', 'L', 'A', 'R', 'K'],
        ['A', 'P', 'T', 'U', 'V', 'B', 'D'],
        ['G', 'H', 'I', 'J', 'Q', 'W', 'X'],
        ['N', 'Z', 'C', 'Y', 'L', 'M', 'P'],
        ['E', 'D', 'K', 'R', 'S', 'T', 'N'],
        ['T', 'B', 'V', 'A', 'G', 'H', 'J'],
        ['X', 'Q', 'F', 'O', 'R', 'C', 'E'],
      ],
      words: [
        { id: 'w1', label: 'SOLAR' },
        { id: 'w2', label: 'MAGNET' },
        { id: 'w3', label: 'FORCE' },
      ],
      placements: [
        { wordId: 'w1', startRow: 0, startCol: 1, endRow: 0, endCol: 5 },
        { wordId: 'w2', startRow: 0, startCol: 0, endRow: 5, endCol: 0 },
        { wordId: 'w3', startRow: 6, startCol: 2, endRow: 6, endCol: 6 },
      ],
      hints: [{ level: 1, text: 'Look down column 1 for MAGNET.' }],
    }),
    findWordQuestion(903, {
      streamId: 2,
      levelId: 6,
      prompt: 'Find the 3 computing words hidden in the grid: BINARY, CODE, ROBOT.',
      explanation: 'Computers process binary data using code that can control hardware such as robots.',
      grid: [
        ['B', 'I', 'N', 'A', 'R', 'Y', 'K'],
        ['M', 'P', 'T', 'V', 'L', 'Q', 'C'],
        ['G', 'H', 'S', 'W', 'X', 'Z', 'O'],
        ['F', 'J', 'U', 'K', 'A', 'N', 'D'],
        ['L', 'M', 'P', 'Q', 'V', 'R', 'E'],
        ['T', 'R', 'O', 'B', 'O', 'T', 'Y'],
        ['Z', 'C', 'S', 'D', 'W', 'X', 'P'],
      ],
      words: [
        { id: 'w1', label: 'BINARY' },
        { id: 'w2', label: 'CODE' },
        { id: 'w3', label: 'ROBOT' },
      ],
      placements: [
        { wordId: 'w1', startRow: 0, startCol: 0, endRow: 0, endCol: 5 },
        { wordId: 'w2', startRow: 1, startCol: 6, endRow: 4, endCol: 6 },
        { wordId: 'w3', startRow: 5, startCol: 1, endRow: 5, endCol: 5 },
      ],
      hints: [{ level: 1, text: 'CODE runs vertically along the rightmost column.' }],
    }),
    findWordQuestion(904, {
      streamId: 3,
      levelId: 11,
      prompt: 'Find the 3 engineering terms in the grid: LEVER, GEAR, BRIDGE.',
      explanation: 'Levers and gears transmit mechanical advantage; bridges span gaps under load.',
      grid: [
        ['K', 'L', 'E', 'V', 'E', 'R', 'M'],
        ['G', 'P', 'T', 'Q', 'W', 'X', 'N'],
        ['E', 'S', 'D', 'F', 'H', 'J', 'Z'],
        ['A', 'C', 'V', 'N', 'M', 'Y', 'T'],
        ['R', 'H', 'K', 'L', 'P', 'W', 'Q'],
        ['X', 'Z', 'T', 'U', 'O', 'A', 'S'],
        ['D', 'B', 'R', 'I', 'D', 'G', 'E'],
      ],
      words: [
        { id: 'w1', label: 'LEVER' },
        { id: 'w2', label: 'GEAR' },
        { id: 'w3', label: 'BRIDGE' },
      ],
      placements: [
        { wordId: 'w1', startRow: 0, startCol: 1, endRow: 0, endCol: 5 },
        { wordId: 'w2', startRow: 1, startCol: 0, endRow: 4, endCol: 0 },
        { wordId: 'w3', startRow: 6, startCol: 1, endRow: 6, endCol: 6 },
      ],
      hints: [{ level: 1, text: 'BRIDGE sits along the bottom row.' }],
    }),
    findWordQuestion(905, {
      streamId: 4,
      levelId: 16,
      prompt: 'Find the 3 mathematics terms in the grid: ANGLE, PRIME, RATIO.',
      explanation: 'Angles measure turns, primes have two divisors, and ratios compare quantities.',
      grid: [
        ['K', 'A', 'N', 'G', 'L', 'E', 'T'],
        ['P', 'V', 'B', 'N', 'M', 'Q', 'W'],
        ['R', 'X', 'C', 'D', 'F', 'H', 'J'],
        ['I', 'S', 'K', 'L', 'Z', 'Y', 'U'],
        ['M', 'T', 'P', 'G', 'W', 'N', 'C'],
        ['E', 'B', 'H', 'J', 'D', 'V', 'S'],
        ['Q', 'X', 'R', 'A', 'T', 'I', 'O'],
      ],
      words: [
        { id: 'w1', label: 'ANGLE' },
        { id: 'w2', label: 'PRIME' },
        { id: 'w3', label: 'RATIO' },
      ],
      placements: [
        { wordId: 'w1', startRow: 0, startCol: 1, endRow: 0, endCol: 5 },
        { wordId: 'w2', startRow: 1, startCol: 0, endRow: 5, endCol: 0 },
        { wordId: 'w3', startRow: 6, startCol: 2, endRow: 6, endCol: 6 },
      ],
      hints: [{ level: 1, text: 'PRIME goes vertically down column 1.' }],
    }),
  ]
}

export default { demoFindWordQuestions }
