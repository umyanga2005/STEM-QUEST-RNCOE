/**
 * Targeted tests for the 5-phase Remediation Plan & two new STEM activity plugins:
 *   - Phase 1.2: QuestionService.health() & cache invalidation
 *   - Phase 4: startRound boundary timing, dynamic maxSessionScore,
 *     timedOut persistence, and cross-level abandonActiveByStudentStream
 *   - Phase 5: diagram-label & equation-balance plugin validation, isolation,
 *     ledger computation, and scoring (including acceptMultiples).
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { QuestionService } from '../../admin/questions/service/question-service.js'
import { createQuestionValidator } from '../../admin/questions/validation/question-validator.js'
import {
  createQuestionMemoryStore,
  createQuestionMemoryRepositories,
  seedQuestionStore,
} from '../../admin/questions/repositories/memory.js'
import { makeDragDropDraft, seedQuestionCatalogue } from '../../admin/questions/testing/fixtures.js'

import { createMemoryStore, createMemoryRepositories } from '../repositories/memory.js'
import { demoBaseData, seedStoreFromBaseData } from '../demo/seed-data.js'
import { demoCurriculumQuestions } from '../demo/curriculum-bank.js'
import { demoDiagramLabelQuestions } from '../demo/diagram-label-demo-questions.js'
import { demoEquationBalanceQuestions } from '../demo/equation-balance-demo-questions.js'
import GameSessionService from '../service/game-session-service.js'

import { diagramLabelPlugin } from '../../activity-engine/plugins/diagram-label/plugin.js'
import { equationBalancePlugin } from '../../activity-engine/plugins/equation-balance/plugin.js'
import { computeSideLedger } from '../../activity-engine/plugins/equation-balance/equation-balance-controller.js'

// ---------------------------------------------------------------------------
// Phase 1.2 — QuestionService.health() aggregation + cache invalidation
// ---------------------------------------------------------------------------

test('Phase 1.2: QuestionService.health aggregates full bank counts and invalidates on write', async () => {
  const store = createQuestionMemoryStore()
  seedQuestionStore(store, seedQuestionCatalogue(store))
  const repos = createQuestionMemoryRepositories(store)
  const service = new QuestionService({
    questionRepository: repos.questionRepository,
    catalogueRepository: repos.catalogueRepository,
    validator: createQuestionValidator(),
  })

  // Seed 3 published rows in science L1 + 1 draft in technology L1
  const now = new Date().toISOString()
  for (let i = 1; i <= 3; i += 1) {
    const draft = makeDragDropDraft({ prompt: `Published Q${i}` })
    store.questions.push({
      id: store.nextId++,
      stream_id: 1,
      level_id: 1,
      activity_type_id: 1,
      prompt: draft.prompt,
      explanation: draft.explanation,
      payload: draft.payload,
      correct_answer: draft.correctAnswer,
      tags: [],
      grade_min: 6,
      grade_max: 8,
      difficulty: 1,
      base_points: 100,
      status: 'published',
      is_flagged: false,
      version: 1,
      created_at: now,
      updated_at: now,
    })
  }
  store.questions.push({
    id: store.nextId++,
    stream_id: 2,
    level_id: 6,
    activity_type_id: 1,
    prompt: 'Tech Draft Q1',
    explanation: 'Explanation',
    payload: makeDragDropDraft().payload,
    correct_answer: makeDragDropDraft().correctAnswer,
    tags: [],
    grade_min: 6,
    grade_max: 8,
    difficulty: 1,
    base_points: 100,
    status: 'draft',
    is_flagged: false,
    version: 1,
    created_at: now,
    updated_at: now,
  })

  const health1 = await service.health()
  assert.equal(health1.byStatus.published, 3)
  assert.equal(health1.byStatus.draft, 1)
  const sciL1 = health1.buckets.find((b) => b.stream === 'science' && b.level === 1)
  assert.equal(sciL1?.published, 3)
  assert.equal(health1.lowPoolGroups.some((g) => g.stream === 'science' && g.level === 1), false)
  assert.equal(health1.lowPoolGroups.some((g) => g.stream === 'science' && g.level === 2), true)

  // Creating a draft invalidates the cached health summary
  await service.create(makeDragDropDraft({ prompt: 'Fresh draft added later' }))
  const health2 = await service.health()
  assert.equal(health2.byStatus.draft, 2)
})

// ---------------------------------------------------------------------------
// Phase 4 — Round timing boundaries, dynamic max score, timeout & abandon
// ---------------------------------------------------------------------------

test('Phase 4: startRound isolates Round 2 elapsed time from Round 1 idle/review time', async () => {
  const store = createMemoryStore()
  const base = demoBaseData()
  base.questions = [...base.questions, ...demoCurriculumQuestions()]
  seedStoreFromBaseData(store, base)
  const repos = createMemoryRepositories(store)

  let fakeNow = 10_000
  const service = new GameSessionService({ ...repos, now: () => fakeNow })

  const started = await service.startSession({ studentId: 1, streamId: 1, levelId: 1 })
  const r1Id = started.currentRound.roundId

  // Round 1 takes 5 seconds
  fakeNow = 15_000
  const r1Submit = await service.submitRound({
    sessionId: started.session.id,
    roundId: r1Id,
    studentId: 1,
    submission: { response: {}, interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 }, timedOut: true },
  })
  assert.equal(r1Submit.feedback.state, 'timeout')
  assert.equal(r1Submit.score.maxSessionScore, 300)
  const r2Id = r1Submit.nextRound.roundId

  // Student reads Round 1 feedback panel for 120 seconds BEFORE entering Round 2!
  fakeNow = 135_000
  const r2Start = await service.startRound({ sessionId: started.session.id, roundId: r2Id, studentId: 1 })
  assert.equal(r2Start.startedAt, 135_000)

  // Round 2 is solved in just 4 seconds — must NOT be penalized for the 120s panel read
  fakeNow = 139_000
  const q2 = store.questions.find((q) => q.id === r1Submit.nextRound.questionId)
  const round2Row = store.rounds.find((r) => r.id === r2Id)
  assert.equal(service.serverElapsedFor(store.gameSessions[0], round2Row, store.rounds), 4_000)

  // Also check timedOut saved non-null answerData payload in student_answers
  const r1Answer = store.answers.find((a) => a.roundId === r1Id)
  assert.ok(r1Answer && r1Answer.answer && r1Answer.answer.timedOut === true)
  assert.ok(q2)
})

test('Phase 4: maxSessionScore adapts dynamically to questionsPerSession and level switch abandons prior session', async () => {
  const store = createMemoryStore()
  const base = demoBaseData()
  base.questions = [...base.questions, ...demoCurriculumQuestions(), ...demoDiagramLabelQuestions()]
  // Set student 1 progress to level 2 unlocked so switching 1 -> 2 is legal
  base.settings = base.settings.map((s) =>
    s.key === 'session.questions_per_session' ? { ...s, value: 4 } : s
  )
  seedStoreFromBaseData(store, base)
  store.studentLevelProgress.push({
    studentId: 1,
    levelId: 1,
    bestScore: 260,
    attempts: 1,
    isCompleted: true,
    completedAt: Date.now(),
  })
  const repos = createMemoryRepositories(store)
  const service = new GameSessionService({ ...repos })

  const s1 = await service.startSession({ studentId: 1, streamId: 1, levelId: 1 })
  assert.equal(s1.currentRound.progress.total, 4)

  const r1Submit = await service.submitRound({
    sessionId: s1.session.id,
    roundId: s1.currentRound.roundId,
    studentId: 1,
    submission: { response: {}, interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 }, timedOut: true },
  })
  assert.equal(r1Submit.score.maxSessionScore, 400)

  // Switching immediately to level 2 in the same stream cleanly abandons s1 without 409 conflict
  const s2 = await service.startSession({ studentId: 1, streamId: 1, levelId: 2 })
  assert.notEqual(s2.session.id, s1.session.id)
  const prev = store.gameSessions.find((s) => s.id === s1.session.id)
  assert.equal(prev.status, 'abandoned')
})

// ---------------------------------------------------------------------------
// Phase 5 — diagram-label plugin contract, isolation, partial & full score
// ---------------------------------------------------------------------------

test('Phase 5: diagram-label plugin renders safely, scores partial & full placements, and rejects invalid inputs', () => {
  const q = demoDiagramLabelQuestions()[0]
  assert.equal(diagramLabelPlugin.validatePayload(q.payload).valid, true)

  const descriptor = diagramLabelPlugin.render({ question: q })
  assert.equal(descriptor.kind, 'diagram-label')
  assert.equal('correctAnswer' in descriptor, false)
  assert.equal(descriptor.hotspots.length, q.payload.hotspots.length)

  // Full credit
  const full = diagramLabelPlugin.validateAnswer({
    submission: {
      questionId: String(q.id),
      response: { placements: q.correctAnswer.placements },
      interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 },
    },
    payload: q.payload,
    correctAnswer: q.correctAnswer,
  })
  assert.equal(full.correct, true)
  const fullScore = diagramLabelPlugin.scoringInputs({ submission: {} }, full)
  assert.equal(fullScore.correctnessFraction, 1)

  // Partial credit (1st placement right, rest swapped)
  const p0 = q.correctAnswer.placements[0]
  const partial = diagramLabelPlugin.validateAnswer({
    submission: {
      questionId: String(q.id),
      response: { placements: [p0] },
      interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 },
    },
    payload: q.payload,
    correctAnswer: q.correctAnswer,
  })
  assert.equal(partial.correct, false)
  assert.equal(partial.detail.correctCount, 1)
  const partialScore = diagramLabelPlugin.scoringInputs({ submission: {} }, partial)
  assert.equal(partialScore.correctnessFraction, 1 / q.payload.hotspots.length)

  // Malformed / duplicate hotspot rejected
  assert.throws(() =>
    diagramLabelPlugin.validateAnswer({
      submission: {
        questionId: String(q.id),
        response: { placements: [p0, p0] },
      },
      payload: q.payload,
      correctAnswer: q.correctAnswer,
    })
  )

  assert.equal(diagramLabelPlugin.availableOn({ featureFlags: { 'diagram-label': false } }), false)
  assert.equal(diagramLabelPlugin.availableOn({}), true)
})

// ---------------------------------------------------------------------------
// Phase 5 — equation-balance plugin ledger, acceptMultiples, & partial scoring
// ---------------------------------------------------------------------------

test('Phase 5: equation-balance computes atom/weight ledgers and scores exact & acceptMultiples answers', () => {
  const chemQ = demoEquationBalanceQuestions().find((q) => q.payload.mode === 'chemistry')
  assert.ok(chemQ, 'chemistry demo question exists')
  assert.equal(equationBalancePlugin.validatePayload(chemQ.payload).valid, true)

  const desc = equationBalancePlugin.render({ question: chemQ })
  assert.equal(desc.kind, 'equation-balance')
  assert.equal('correctAnswer' in desc, false)

  // Check atom ledger helper
  const expectedMap = Object.fromEntries(chemQ.correctAnswer.coefficients.map((c) => [c.termId, c.value]))
  const balancedLedger = computeSideLedger(chemQ.payload.terms, expectedMap)
  assert.equal(balancedLedger.kind, 'atoms')
  assert.equal(balancedLedger.balanced, true)

  // Exact match
  const exact = equationBalancePlugin.validateAnswer({
    submission: {
      questionId: String(chemQ.id),
      response: { coefficients: chemQ.correctAnswer.coefficients },
      interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 },
    },
    payload: chemQ.payload,
    correctAnswer: chemQ.correctAnswer,
  })
  assert.equal(exact.correct, true)

  // Scaled 2x multiple when acceptMultiples === true
  const scaled = equationBalancePlugin.validateAnswer({
    submission: {
      questionId: String(chemQ.id),
      response: {
        coefficients: chemQ.correctAnswer.coefficients.map((c) => ({ termId: c.termId, value: c.value * 2 })),
      },
      interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 },
    },
    payload: chemQ.payload,
    correctAnswer: { ...chemQ.correctAnswer, acceptMultiples: true },
  })
  assert.equal(scaled.correct, true)

  // Partial credit when one coefficient is off
  const tweaked = chemQ.correctAnswer.coefficients.map((c, idx) =>
    idx === 0 ? { ...c, value: c.value + 1 } : c
  )
  const partial = equationBalancePlugin.validateAnswer({
    submission: {
      questionId: String(chemQ.id),
      response: { coefficients: tweaked },
      interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 },
    },
    payload: chemQ.payload,
    correctAnswer: { ...chemQ.correctAnswer, acceptMultiples: false },
  })
  assert.equal(partial.correct, false)
  assert.equal(partial.detail.correctCount, chemQ.payload.terms.length - 1)

  // Algebra/physics unitWeight ledger
  const algQ = demoEquationBalanceQuestions().find((q) => q.payload.mode === 'algebra')
  if (algQ) {
    const algMap = Object.fromEntries(algQ.correctAnswer.coefficients.map((c) => [c.termId, c.value]))
    const weightLedger = computeSideLedger(algQ.payload.terms, algMap)
    assert.equal(weightLedger.kind, 'weight')
    assert.equal(weightLedger.balanced, true)
  }
})
