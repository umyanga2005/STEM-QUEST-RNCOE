/**
 * Game Session — sorting demo questions (Task 4.7).
 *
 * Dev-server-only sorting content for the browser demo, built from the Task
 * 3.2 schema example fixtures (no new production-question content is
 * authored). This module is never imported by the React client bundle
 * (correct answers stay server-side with the demo API).
 */

import grade6to7Payload from '../../../../schemas/examples/sorting/valid-payload-grade6-7.json' with { type: 'json' }
import grade6to7Answer from '../../../../schemas/examples/sorting/valid-correct-answer.json' with { type: 'json' }
import grade9to11Payload from '../../../../schemas/examples/sorting/valid-payload-grade9-11.json' with { type: 'json' }

const SORTING_ACTIVITY_TYPE_ID = 4
const SCIENCE_STREAM_ID = 1
const LEVEL_1 = 1

function sortingQuestion(id, { prompt, instructions, payload, correctAnswer, hints, basePoints = 100, streamId = 1, levelId = 1, difficulty = 1 }) {
  return {
    id,
    streamId,
    levelId,
    activityTypeId: SORTING_ACTIVITY_TYPE_ID,
    activityType: 'sorting',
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

export function demoSortingQuestions() {
  return [
    sortingQuestion(301, {
      prompt: 'Sort each waste item into Recyclable or Compostable.',
      instructions: 'Assign every item to its matching bin.',
      payload: grade6to7Payload,
      correctAnswer: grade6to7Answer,
      hints: [{ level: 1, text: 'Food scraps compost naturally; clean glass, paper, and metal recycle.' }],
    }),
    sortingQuestion(302, {
      prompt: 'Classify each element as a Non-metal or a Metal.',
      instructions: 'Place all six chemical elements into the right category.',
      payload: grade9to11Payload,
      correctAnswer: {
        assignments: [
          { itemId: 'i1', categoryId: 'c1' },
          { itemId: 'i2', categoryId: 'c1' },
          { itemId: 'i3', categoryId: 'c1' },
          { itemId: 'i4', categoryId: 'c1' },
          { itemId: 'i5', categoryId: 'c2' },
          { itemId: 'i6', categoryId: 'c2' },
        ],
      },
      hints: [{ level: 1, text: 'Iron (Fe) and Gold (Au) are metals.' }],
    }),
  ]
}

export default { demoSortingQuestions }
