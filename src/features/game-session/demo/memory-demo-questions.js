/**
 * Game Session — memory demo questions (Task 4.11).
 *
 * Dev-server-only memory content for the browser demo, built directly from the
 * Task 3.2 schema example fixtures (no new production question content is
 * authored). Correct answers are inline demo values that match the fixtures.
 * This module is never imported by the React client bundle (correct answers
 * stay server-side with the demo API).
 *
 * Self-consistency: each demo correct answer covers exactly the cards of its
 * payload once, with group sizes matching the deck type (pairs = 2, sets = 3–4).
 */

import minimalPayload from '../../../../schemas/examples/memory/minimal-valid-payload.json' with { type: 'json' }
import grade6to7Payload from '../../../../schemas/examples/memory/valid-payload-grade6-7.json' with { type: 'json' }
import grade9to11Payload from '../../../../schemas/examples/memory/valid-payload-grade9-11.json' with { type: 'json' }
import validCorrectAnswer from '../../../../schemas/examples/memory/valid-correct-answer.json' with { type: 'json' }

const MEMORY_ACTIVITY_TYPE_ID = 8
const SCIENCE_STREAM_ID = 1
const LEVEL_1 = 1

function memoryQuestion(id, { prompt, instructions, payload, correctAnswer, hints, basePoints = 100, streamId = 1, levelId = 1, difficulty = 1 }) {
  return {
    id,
    streamId,
    levelId,
    activityTypeId: MEMORY_ACTIVITY_TYPE_ID,
    activityType: 'memory',
    prompt,
    instructions,
    payload,
    correctAnswer,
    hints,
    basePoints,
    timerOverrideSeconds: null,
    difficulty,
    gradeMin: 6,
    gradeMax: 11,
    status: 'published',
  }
}

export function demoMemoryQuestions() {
  return [
    memoryQuestion(601, {
      prompt: 'Memorize each animal and its diet group, then match pairs.',
      instructions: 'Flip matching pairs during the recall phase.',
      payload: grade6to7Payload,
      correctAnswer: {
        groups: [
          { groupId: 'g1', cardIds: ['c1', 'c2'] },
          { groupId: 'g2', cardIds: ['c3', 'c4'] },
        ],
      },
      hints: [{ level: 1, text: 'Lions eat meat (carnivore); rabbits eat plants (herbivore).' }],
    }),
    memoryQuestion(602, {
      prompt: 'Match each algebra expression to its equivalent expanded or solved form.',
      instructions: 'Remember where equivalent expressions sit before pairing them.',
      payload: grade9to11Payload,
      correctAnswer: validCorrectAnswer,
      hints: [{ level: 1, text: 'Factor out common numbers like 2(x + 2) = 2x + 4.' }],
    }),
    memoryQuestion(603, {
      prompt: 'Match each chemical formula with its common name.',
      instructions: 'Study the four cards, then pair formulas with names.',
      payload: minimalPayload,
      correctAnswer: {
        groups: [
          { groupId: 'g1', cardIds: ['c1', 'c2'] },
          { groupId: 'g2', cardIds: ['c3', 'c4'] },
        ],
      },
      hints: [{ level: 1, text: 'CO2 is carbon dioxide.' }],
    }),
  ]
}

export default { demoMemoryQuestions }