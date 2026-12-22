/**
 * v2.0.0 Exhibition Console — Built-in Staff Auth, Per-Student Quiz Profile,
 * Timeout Handling & Question Bank Verification Tests.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  StaffAuthService,
  MemoryStaffStore,
  STAFF_COOKIE_NAME,
  parseStaffCookie,
} from '../auth/staff-auth-service.js'
import { AdminService } from '../service/admin-service.js'
import { createAdminApi } from '../api/server.js'
import { ADMIN_ERROR_CODES } from '../errors.js'
import { AdminConsoleService } from '../service/admin-console-service.js'
import { QuestionService } from '../questions/service/question-service.js'
import { createSupabaseQuestionRepositories } from '../questions/repositories/supabase.js'
import { createQuestionValidator } from '../questions/validation/question-validator.js'
import { makeDragDropDraft } from '../questions/testing/fixtures.js'

import { createMemoryStore, createMemoryRepositories } from '../../game-session/repositories/memory.js'
import { createFakeSupabaseClient } from '../../game-session/testing/fake-supabase-client.js'
import { demoBaseData, seedStoreFromBaseData } from '../../game-session/demo/seed-data.js'
import { demoCurriculumQuestions } from '../../game-session/demo/curriculum-bank.js'
import { demoFindWordQuestions } from '../../game-session/demo/find-word-demo-questions.js'
import { demoDiagramLabelQuestions } from '../../game-session/demo/diagram-label-demo-questions.js'
import { demoEquationBalanceQuestions } from '../../game-session/demo/equation-balance-demo-questions.js'
import GameSessionService from '../../game-session/service/game-session-service.js'
import { createDemoApi } from '../../game-session/api/dev-server.js'
import { findWordPlugin } from '../../activity-engine/plugins/find-word/plugin.js'
import { diagramLabelPlugin } from '../../activity-engine/plugins/diagram-label/plugin.js'
import { equationBalancePlugin } from '../../activity-engine/plugins/equation-balance/plugin.js'
import { questionApiClient } from '../../admin-questions/client/client.js'
import { createAdminAuthController, ADMIN_AUTH_STATUS } from '../../admin-auth/auth/admin-auth-controller.js'

function buildStaffApiHarness() {
  const store = new MemoryStaffStore()
  const staffAuthService = new StaffAuthService({
    store,
    secret: 'unit-test-staff-hmac-secret-0123456789abcdef',
  })
  const adminService = new AdminService({
    adminRepository: { findActiveByAuthUserId: async () => null },
    supabaseClient: null,
    staffAuthService,
  })
  const app = createAdminApi({ adminService, staffAuthService })
  return { store, staffAuthService, adminService, app }
}

test('StaffAuthService: first-run setup, cookie token, role RBAC, tamper rejection, and last superadmin protection', async () => {
  const { staffAuthService, app } = buildStaffApiHarness()

  // 1. Initial public status reports setupRequired (needsSetup === true)
  const status0 = await staffAuthService.getPublicStatus()
  assert.equal(status0.needsSetup, true)

  // 2. First-run setup via HTTP creates superadmin and issues HttpOnly cookie
  const setupRes = await app.request('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      username: 'booth-chief',
      displayName: 'Chief Coordinator',
      password: 'exhibition-pass-1',
    }),
  })
  assert.equal(setupRes.status, 201)
  const setupBody = await setupRes.json()
  assert.equal(setupBody.admin.role, 'superadmin')
  assert.equal(setupBody.admin.username, 'booth-chief')
  const setCookie = setupRes.headers.get('set-cookie') ?? ''
  const superToken = parseStaffCookie(setCookie)
  assert.ok(superToken && superToken.startsWith('sqstaff.'), 'Set-Cookie contains signed sqstaff token')

  // 3. Second setup attempt is rejected with 403 Forbidden
  const secondSetup = await app.request('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      username: 'intruder',
      displayName: 'Intruder',
      password: 'intruder-pass-1',
    }),
  })
  assert.equal(secondSetup.status, 403)
  assert.equal((await secondSetup.json()).error.code, ADMIN_ERROR_CODES.FORBIDDEN)

  // 4. Wrong password is rejected (401)
  const badLogin = await app.request('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'booth-chief', password: 'wrong-password' }),
  })
  assert.equal(badLogin.status, 401)

  // 5. Valid login succeeds
  const goodLogin = await app.request('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'booth-chief', password: 'exhibition-pass-1' }),
  })
  assert.equal(goodLogin.status, 200)

  // 6. Tampered token is rejected (401)
  const tamperedToken = `${superToken.slice(0, -4)}AAAA`
  const tamperRes = await app.request('/api/admin/me', {
    headers: { cookie: `${STAFF_COOKIE_NAME}=${encodeURIComponent(tamperedToken)}` },
  })
  assert.equal(tamperRes.status, 401)

  // 7. Superadmin can create coordinator and reviewer accounts
  const createCoord = await app.request('/api/admin/staff', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: `${STAFF_COOKIE_NAME}=${encodeURIComponent(superToken)}`,
    },
    body: JSON.stringify({
      username: 'helper-desk',
      displayName: 'Desk Coordinator',
      role: 'coordinator',
      password: 'coord-pass-1',
    }),
  })
  assert.equal(createCoord.status, 201)

  const createRev = await app.request('/api/admin/staff', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: `${STAFF_COOKIE_NAME}=${encodeURIComponent(superToken)}`,
    },
    body: JSON.stringify({
      username: 'qa-reviewer',
      displayName: 'Content Reviewer',
      role: 'reviewer',
      password: 'reviewer-pass-1',
    }),
  })
  assert.equal(createRev.status, 201)

  // 8. Coordinator & reviewer are blocked (403) from creating staff
  for (const [user, pass] of [
    ['helper-desk', 'coord-pass-1'],
    ['qa-reviewer', 'reviewer-pass-1'],
  ]) {
    const { token } = await staffAuthService.login({ username: user, password: pass })
    const blocked = await app.request('/api/admin/staff', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        username: 'unauth-user',
        role: 'reviewer',
        password: 'some-password',
      }),
    })
    assert.equal(blocked.status, 403, `${user} must be blocked from creating staff`)
  }

  // 9. Last active superadmin cannot be deleted or deactivated
  const deleteSelf = await staffAuthService.deleteStaff('staff-1', 'staff-1')
  assert.equal(deleteSelf.status, 409)
  const deleteFromOther = await staffAuthService.deleteStaff('staff-1', 'staff-2')
  assert.equal(deleteFromOther.status, 409)
})

test('GameSessionService: per-student quizProfile accommodations, answer isolation, solutionSummary & timeout handling', async () => {
  const store = createMemoryStore()
  const base = demoBaseData()
  base.questions = [
    ...base.questions,
    ...demoFindWordQuestions(),
    ...demoCurriculumQuestions(),
  ]
  seedStoreFromBaseData(store, base)

  // Apply special-needs quizProfile to student 1
  const student1 = store.students.find((s) => s.id === 1)
  student1.quizProfile = {
    allowedActivityTypes: ['matching'],
    extraTimeSeconds: 30,
    extraHearts: 2,
    untimed: true,
    difficultyOverride: null,
    gradeOverride: null,
    accommodationNotes: 'Needs untimed matching focus.',
    preset: 'custom',
  }

  const repos = createMemoryRepositories(store)
  const service = new GameSessionService({ ...repos })

  const started = await service.startSession({ studentId: 1, streamId: 1, levelId: 1 })
  assert.ok(started.currentRound)
  assert.equal(started.currentRound.activityType, 'matching')
  assert.equal(started.currentRound.timer.allowedSeconds, 120) // 90s level 1 + 30s extraTimeSeconds
  assert.equal(started.currentRound.timer.untimed, true)
  assert.equal(started.currentRound.timer.mode, 'untimed')
  assert.equal(started.currentRound.timer.overtimePenaltyPerSecond, 0)
  assert.equal(started.currentRound.accommodations.extraHearts, 2)

  // Pre-submit descriptors NEVER contain solutionSummary or correctAnswer
  const current = await service.getCurrentRound({ sessionId: started.session.id, studentId: 1 })
  for (const obj of [started, current]) {
    const raw = JSON.stringify(obj)
    assert.ok(!raw.includes('solutionSummary'), 'start/getCurrent must not expose solutionSummary')
    assert.ok(!raw.includes('correctAnswer'), 'start/getCurrent must not expose correctAnswer')
  }

  // Every selected question in the session respects allowedActivityTypes: ['matching']
  for (const roundRow of store.rounds) {
    assert.equal(roundRow.activityType, 'matching')
  }

  // Submitting timedOut: true with empty response scores 0, returns timeout feedback, and exposes solutionSummary post-submit
  const timedOutRes = await service.submitRound({
    sessionId: started.session.id,
    roundId: started.currentRound.roundId,
    studentId: 1,
    submission: { response: {}, interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 }, timedOut: true },
  })
  assert.equal(timedOutRes.roundResult.pointsEarned, 0)
  assert.equal(timedOutRes.roundResult.correct, false)
  assert.equal(timedOutRes.feedback.state, 'timeout')
  assert.ok(timedOutRes.roundResult.solutionSummary, 'solutionSummary appears post-submit')
  assert.ok(
    Array.isArray(timedOutRes.roundResult.solutionSummary.items) &&
      timedOutRes.roundResult.solutionSummary.items.length > 0,
    'solutionSummary explains expected answer items after submission'
  )
})

test('Question bank integrity: all find-word demo questions validate and curriculum bank excludes retired image-interaction', () => {
  const findWordList = demoFindWordQuestions()
  assert.ok(findWordList.length >= 5)

  for (const q of findWordList) {
    const semantic = findWordPlugin.validatePayload(q.payload)
    assert.equal(semantic.valid, true, `find-word q${q.id} payload must be valid`)

    const res = findWordPlugin.validateAnswer({
      submission: {
        questionId: String(q.id),
        response: { selections: q.correctAnswer.placements },
        interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 },
      },
      payload: q.payload,
      correctAnswer: q.correctAnswer,
    })
    assert.equal(res.correct, true, `find-word q${q.id} official placements must validate cleanly`)
  }

  const curriculum = demoCurriculumQuestions()
  assert.ok(curriculum.length >= 150, `expected broad curriculum bank, got ${curriculum.length}`)
  const retired = curriculum.filter((q) => q.activityType === 'image-interaction')
  assert.equal(retired.length, 0, 'curriculum bank must contain zero retired image-interaction questions')

  // Verify coverage across all 4 streams x 5 levels (levelIds 1..20)
  const coveredLevelIds = new Set(curriculum.map((q) => q.levelId))
  for (let levelId = 1; levelId <= 20; levelId += 1) {
    assert.ok(coveredLevelIds.has(levelId), `levelId ${levelId} must have curriculum questions`)
  }

  // Verify diagram-label & equation-balance demo banks validate cleanly
  const diagramList = demoDiagramLabelQuestions()
  assert.ok(diagramList.length >= 4)
  for (const q of diagramList) {
    assert.equal(diagramLabelPlugin.validatePayload(q.payload).valid, true, `diagram-label q${q.id} payload valid`)
    const res = diagramLabelPlugin.validateAnswer({
      submission: {
        questionId: String(q.id),
        response: { placements: q.correctAnswer.placements.map((p) => ({ ...p })) },
        interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 },
      },
      payload: q.payload,
      correctAnswer: q.correctAnswer,
    })
    assert.equal(res.correct, true, `diagram-label q${q.id} official placements validate`)
  }

  const eqList = demoEquationBalanceQuestions()
  assert.ok(eqList.length >= 4)
  for (const q of eqList) {
    assert.equal(equationBalancePlugin.validatePayload(q.payload).valid, true, `equation-balance q${q.id} payload valid`)
    const res = equationBalancePlugin.validateAnswer({
      submission: {
        questionId: String(q.id),
        response: { coefficients: q.correctAnswer.coefficients.map((c) => ({ ...c })) },
        interactionMetrics: { attemptsUsed: 1, hintsUsed: 0 },
      },
      payload: q.payload,
      correctAnswer: q.correctAnswer,
    })
    assert.equal(res.correct, true, `equation-balance q${q.id} official coefficients validate`)
  }
})

test('Admin auth issues cross-site iframe cookie under HTTPS proxy and returns Bearer token', async () => {
  const { app } = buildStaffApiHarness()
  const setupRes = await app.request('/api/admin/auth/setup', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-proto': 'https',
    },
    body: JSON.stringify({
      username: 'iframe-admin',
      displayName: 'Iframe Admin',
      password: 'iframe-pass-1',
    }),
  })
  assert.equal(setupRes.status, 201)
  const setupJson = await setupRes.json()
  assert.ok(typeof setupJson.token === 'string' && setupJson.token.startsWith('sqstaff.'))
  const setCookie = setupRes.headers.get('set-cookie') ?? ''
  assert.match(setCookie, /SameSite=None/)
  assert.match(setCookie, /Secure/)
  assert.match(setCookie, /Partitioned/)

  const loginRes = await app.request('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'iframe-admin', password: 'iframe-pass-1' }),
  })
  assert.equal(loginRes.status, 200)
  const loginJson = await loginRes.json()
  assert.ok(typeof loginJson.token === 'string' && loginJson.token.startsWith('sqstaff.'))
})

test('QuestionService resolves level numbers across streams and stores non-UUID staff actions safely', async () => {
  const { client } = createFakeSupabaseClient()
  const repos = createSupabaseQuestionRepositories({ client })
  const qService = new QuestionService({
    questionRepository: repos.questionRepository,
    catalogueRepository: repos.catalogueRepository,
    validator: createQuestionValidator(),
    adminActionRepository: repos.adminActionRepository,
    mediaRepository: repos.mediaRepository,
  })

  const staffAdmin = { id: 'staff-1', username: 'booth-chief', displayName: 'Chief', role: 'superadmin' }
  const createdSci = await qService.create(
    makeDragDropDraft({ stream: 'science', level: 1, prompt: 'Science level 1 question prompt' }),
    { admin: staffAdmin }
  )
  const createdMath = await qService.create(
    makeDragDropDraft({ stream: 'mathematics', level: 1, prompt: 'Math level 1 question prompt' }),
    { admin: staffAdmin }
  )
  assert.equal(createdSci.question.level, 1)
  assert.equal(createdMath.question.level, 1)

  const levelOneAll = await qService.list({ level: 1 })
  assert.equal(levelOneAll.total, 2, 'level=1 filter without stream finds both science L1 and math L1')

  const mathLevelOne = await qService.list({ stream: 'mathematics', level: 1 })
  assert.equal(mathLevelOne.total, 1)
  assert.equal(mathLevelOne.questions[0].prompt, 'Math level 1 question prompt')

  const audit = await qService.audit(createdMath.question.id)
  assert.equal(audit.actions.length, 1)
  assert.equal(audit.actions[0].adminId, null, 'non-UUID staff id maps to null in uuid admin_id column')
  assert.equal(audit.actions[0].details.staffId, 'staff-1')
})

test('GameSessionService skips unregistered legacy activity types and falls back to same-stream siblings on sparse levels', async () => {
  const store = createMemoryStore()
  const base = demoBaseData()
  const validL1 = base.questions.find((q) => q.streamId === 1 && q.levelId === 1)
  const siblingQuestions = base.questions
    .filter((q) => q.streamId === 1)
    .slice(1, 4)
    .map((q, idx) => ({ ...q, id: 9800 + idx, levelId: 2 }))

  base.questions = [
    validL1,
    {
      ...validL1,
      id: 9901,
      activityTypeId: 99,
      activityType: 'image-interaction',
      prompt: 'Retired image interaction question',
    },
    ...siblingQuestions,
  ]
  seedStoreFromBaseData(store, base)

  const repos = createMemoryRepositories(store)
  const service = new GameSessionService({ ...repos })

  const started = await service.startSession({ studentId: 1, streamId: 1, levelId: 1 })
  assert.equal(started.session.streamId, 1)
  assert.equal(started.session.levelId, 1)
  assert.equal(store.rounds.length, 3)
  assert.ok(
    store.rounds.every((r) => r.activityType !== 'image-interaction'),
    'unregistered legacy activity types are excluded before selection'
  )
  assert.ok(
    store.rounds.some((r) => r.questionId === validL1.id),
    'prefers questions from the active level before filling from same-stream siblings'
  )
})

test('AdminConsoleService.getDiagnostics reports schema health, key booleans, and 4x5 question matrix', async () => {
  const { client, db } = createFakeSupabaseClient()
  db.tables.questions.rows.push(
    {
      id: 1,
      stream_id: 1,
      level_id: 1,
      activity_type_id: 1,
      status: 'published',
      meta: {},
    },
    {
      id: 2,
      stream_id: 2,
      level_id: 6,
      activity_type_id: 2,
      status: 'draft',
      meta: {},
    }
  )
  const consoleService = new AdminConsoleService({
    mode: 'supabase',
    supabaseClient: client,
    runtimeInfo: {
      getStatus: () => ({
        mode: 'supabase',
        lastAttemptAt: new Date().toISOString(),
        lastConnectedAt: new Date().toISOString(),
        lastError: null,
        latencyMs: 12,
        env: {
          hasSupabaseUrl: true,
          hasViteSupabaseUrl: true,
          hasServiceRoleKey: true,
          hasAnonKey: true,
        },
      }),
    },
  })

  const diag = await consoleService.getDiagnostics()
  assert.equal(diag.connection.mode, 'supabase')
  assert.equal(diag.env.hasServiceRoleKey, true)
  assert.equal(diag.questionPool.totalPublished, 1)
  assert.equal(diag.questionPool.totalDraft, 1)
  assert.equal(diag.questionPool.streams.length, 4)
  assert.equal(diag.questionPool.streams[0].publishedTotal, 1)
})

test('Question API accepts both /api/admin/questions and /api/admin/questions/ and questionApiClient omits stray slash', async () => {
  const { app } = createDemoApi()
  const setupRes = await app.request('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'q-tester', displayName: 'Q Tester', password: 'password123' }),
  })
  const { token } = await setupRes.json()

  for (const url of [
    '/api/admin/questions?limit=50&offset=0',
    '/api/admin/questions/?limit=50&offset=0',
    '/api/admin/questions/?limit=500',
    '/api/admin/questions/review',
  ]) {
    const res = await app.request(url, { headers: { authorization: `Bearer ${token}` } })
    assert.equal(res.status, 200, `expected 200 for ${url}`)
  }

  let capturedUrl = null
  const origFetch = globalThis.fetch
  globalThis.fetch = async (url) => {
    capturedUrl = String(url)
    return new Response(JSON.stringify({ questions: [], total: 0, limit: 50, offset: 0 }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  try {
    await questionApiClient.list(token, { limit: 50, offset: 0 })
    assert.equal(capturedUrl, '/api/admin/questions?limit=50&offset=0')
  } finally {
    globalThis.fetch = origFetch
  }
})

test('StaffAuthService derives a stable fallback secret across instances and /api/admin/auth/status avoids unnecessary 401 calls', async () => {
  const sharedStore = new MemoryStaffStore()
  const svcA = new StaffAuthService({ store: sharedStore })
  const { admin, token } = await svcA.setupInitialSuperAdmin({
    username: 'stable-admin',
    displayName: 'Stable Admin',
    password: 'password123',
  })
  assert.equal(admin.role, 'superadmin')

  const svcB = new StaffAuthService({ store: sharedStore })
  const verified = await svcB.verifyToken(token)
  assert.equal(verified.id, admin.id)

  let meCalled = false
  const ctrl = createAdminAuthController({
    authClientFactory: () => {
      throw new Error('no supabase')
    },
    adminApiClient: {
      getAuthStatus: async () => ({
        available: true,
        needsSetup: false,
        supabaseAvailable: false,
        roles: ['superadmin'],
        hasSession: false,
      }),
      getMe: async () => {
        meCalled = true
        throw new Error('should not be called when hasSession is false and no token exists')
      },
    },
    storage: { read: () => null, write: () => {}, clear: () => {} },
  })
  await ctrl.restore()
  assert.equal(meCalled, false)
  assert.equal(ctrl.getSnapshot().status, ADMIN_AUTH_STATUS.UNAUTHENTICATED)
})
