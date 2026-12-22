/**
 * Admin Console — Unified Service & Repositories (v2.0.0).
 *
 * Replaces direct browser Supabase calls in AdminStudents, AdminProgress,
 * AdminLeaderboards, AdminAchievements, and AdminSettings with a single
 * authoritative server surface backed by EITHER Supabase (service role) OR
 * the in-memory exhibition stores.
 *
 * Free-Plan Guardrails:
 *   - Short-TTL (15s) response cache for aggregate overview reads.
 *   - Paginated student queries (`limit`, `offset`) and targeted per-student reads.
 *   - Zero client polling or Realtime subscriptions.
 */

import { normalizeQuizProfile } from '../../student/quiz-profile.js'
import { getSupabaseServerClient } from '../../game-session/repositories/supabase-client.js'

const SUPPORTED_ACTIVITY_SLUGS = new Set([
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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const SCORE_BUCKETS = Object.freeze([
  { key: '0-50', label: '0–50', min: 0, max: 50 },
  { key: '51-100', label: '51–100', min: 51, max: 100 },
  { key: '101-150', label: '101–150', min: 101, max: 150 },
  { key: '151-200', label: '151–200', min: 151, max: 200 },
  { key: '201-250', label: '201–250', min: 201, max: 250 },
  { key: '251-300', label: '251–300', min: 251, max: 300 },
])

export const DEFAULT_ADMIN_SETTINGS = Object.freeze({
  'session.questions_per_session': 3,
  'scoring.hint_deduction': 5,
  'scoring.attempt_deduction': 10,
  'scoring.pass_threshold': 150,
  'auth.session_ttl_seconds': 3600,
  'exhibition.kiosk_mode': true,
  'exhibition.allow_registration': true,
})

function maybeUuid(val) {
  return typeof val === 'string' && UUID_RE.test(val) ? val : null
}

function buildScoreBuckets(completedSessions) {
  const distribution = SCORE_BUCKETS.map((bucket) => ({
    ...bucket,
    count: completedSessions.filter(
      (s) => (s.totalScore ?? s.total_score ?? 0) >= bucket.min && (s.totalScore ?? s.total_score ?? 0) <= bucket.max
    ).length,
  }))
  const maxCount = Math.max(1, ...distribution.map((b) => b.count))
  return distribution.map((b) => ({ ...b, pct: Math.round((b.count / maxCount) * 100) }))
}

function formatDateTime(val) {
  if (!val) return 'Never'
  try {
    const d = new Date(val)
    if (Number.isNaN(d.valueOf())) return 'Never'
    const tz = process.env.APP_TIMEZONE || 'UTC'
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: tz,
    })
  } catch {
    return 'Never'
  }
}

export class AdminConsoleService {
  constructor({
    mode = 'memory',
    supabaseClient = null,
    gameStore = null,
    studentStore = null,
    leaderboardStore = null,
    achievementsStore = null,
    missionStore = null,
    runtimeInfo = null,
  } = {}) {
    this.mode = mode
    this.client = supabaseClient
    this.gameStore = gameStore
    this.studentStore = studentStore
    this.leaderboardStore = leaderboardStore
    this.achievementsStore = achievementsStore
    this.missionStore = missionStore
    this.runtimeInfo = runtimeInfo
    this.cache = new Map()
  }

  #cached(key, ttlMs, loader) {
    const hit = this.cache.get(key)
    if (hit && Date.now() < hit.expiresAt) {
      return Promise.resolve(hit.value)
    }
    return loader().then((val) => {
      this.cache.set(key, { value: val, expiresAt: Date.now() + ttlMs })
      return val
    })
  }

  invalidateCache(prefix = '') {
    for (const key of this.cache.keys()) {
      if (!prefix || key.startsWith(prefix)) this.cache.delete(key)
    }
  }

  // ---------------------------------------------------------------------------
  // Students + Per-Student Special-Needs & Quiz Management
  // ---------------------------------------------------------------------------

  async listStudents({ q = '', limit = 50, offset = 0 } = {}) {
    const cleanQ = String(q ?? '').trim().toLowerCase()
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50))
    const safeOffset = Math.max(0, Number(offset) || 0)

    if (this.mode === 'supabase') {
      return this.#listStudentsSupabase({ q: cleanQ, limit: safeLimit, offset: safeOffset })
    }
    return this.#listStudentsMemory({ q: cleanQ, limit: safeLimit, offset: safeOffset })
  }

  async #listStudentsMemory({ q, limit, offset }) {
    const seen = new Map()
    const merged = []
    for (const s of [...(this.studentStore?.students ?? []), ...(this.gameStore?.students ?? [])]) {
      if (!s || seen.has(s.id)) continue
      seen.set(s.id, true)
      merged.push(s)
    }

    const schoolMap = new Map((this.studentStore?.schools ?? []).map((sc) => [sc.id, sc.name]))
    const sessions = this.gameStore?.gameSessions ?? []
    const grants = this.gameStore?.specialAccess ?? []
    const studentSessions = this.studentStore?.sessions ?? []

    const filtered = merged
      .filter((s) => {
        if (!q) return true
        return (
          String(s.fullName ?? '').toLowerCase().includes(q) ||
          String(s.loginCode ?? '').toLowerCase().includes(q) ||
          String(s.initials ?? '').toLowerCase().includes(q)
        )
      })
      .sort((a, b) => b.id - a.id)

    const slice = filtered.slice(offset, offset + limit).map((s) => {
      const sGames = sessions.filter((g) => g.studentId === s.id)
      const sGrants = grants.filter((g) => g.studentId === s.id && g.isActive !== false)
      const lastLoginRow = studentSessions
        .filter((ss) => ss.studentId === s.id)
        .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))[0]
      return {
        id: s.id,
        initials: s.initials ?? '—',
        name: s.fullName ?? '—',
        school: schoolMap.get(s.schoolId) ?? 'Exhibition Booth',
        grade: s.grade ?? '—',
        kioskCode: s.loginCode ?? '—',
        registered: 'Today',
        missions: sGames.length,
        completedMissions: sGames.filter((g) => g.status === 'completed').length,
        activeSessions: sGames.filter((g) => g.status === 'active').length,
        specialAccessCount: sGrants.length,
        quizProfile: normalizeQuizProfile(s.quizProfile),
        status: s.status ?? 'active',
        lastLogin: lastLoginRow?.createdAt ? formatDateTime(lastLoginRow.createdAt) : 'Never',
      }
    })

    return { students: slice, total: filtered.length, limit, offset }
  }

  async #listStudentsSupabase({ q, limit, offset }) {
    let query = this.client
      .from('students')
      .select('id, initials, full_name, grade, school_id, login_code, created_at, status, quiz_profile', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (q) {
      query = query.or(`full_name.ilike.%${q}%,login_code.ilike.%${q}%,initials.ilike.%${q}%`)
    }

    let res = await query
    if (res.error && String(res.error.message).includes('quiz_profile')) {
      let fallback = this.client
        .from('students')
        .select('id, initials, full_name, grade, school_id, login_code, created_at, status', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1)
      if (q) fallback = fallback.or(`full_name.ilike.%${q}%,login_code.ilike.%${q}%,initials.ilike.%${q}%`)
      res = await fallback
    }
    if (res.error) throw new Error(`listStudents failed: ${res.error.message}`)

    const rows = res.data ?? []
    if (rows.length === 0) return { students: [], total: res.count ?? 0, limit, offset }

    const studentIds = rows.map((r) => r.id)
    const schoolIds = [...new Set(rows.map((r) => r.school_id).filter(Boolean))]

    const [{ data: sessions }, { data: grants }, { data: schools }] = await Promise.all([
      this.client.from('game_sessions').select('student_id, status').in('student_id', studentIds),
      this.client.from('special_access').select('student_id, is_active').in('student_id', studentIds).eq('is_active', true),
      schoolIds.length > 0 ? this.client.from('schools').select('id, name').in('id', schoolIds) : Promise.resolve({ data: [] }),
    ])

    let lastLoginMap = {}
    try {
      const { data: logins } = await this.client.rpc('get_student_last_logins')
      for (const row of logins ?? []) lastLoginMap[row.student_id] = row.last_login_at
    } catch {
      /* best effort */
    }

    const schoolMap = new Map((schools ?? []).map((sc) => [sc.id, sc.name]))
    const statsByStudent = new Map()
    for (const sess of sessions ?? []) {
      const cur = statsByStudent.get(sess.student_id) ?? { total: 0, completed: 0, active: 0 }
      cur.total += 1
      if (sess.status === 'completed') cur.completed += 1
      if (sess.status === 'active') cur.active += 1
      statsByStudent.set(sess.student_id, cur)
    }
    const grantCount = new Map()
    for (const g of grants ?? []) {
      grantCount.set(g.student_id, (grantCount.get(g.student_id) ?? 0) + 1)
    }

    return {
      students: rows.map((s) => {
        const st = statsByStudent.get(s.id) ?? { total: 0, completed: 0, active: 0 }
        return {
          id: s.id,
          initials: s.initials ?? '—',
          name: s.full_name ?? '—',
          school: schoolMap.get(s.school_id) ?? '—',
          grade: s.grade ?? '—',
          kioskCode: s.login_code ?? '—',
          registered: s.created_at ? String(s.created_at).slice(0, 10) : '—',
          missions: st.total,
          completedMissions: st.completed,
          activeSessions: st.active,
          specialAccessCount: grantCount.get(s.id) ?? 0,
          quizProfile: normalizeQuizProfile(s.quiz_profile),
          status: s.status ?? 'active',
          lastLogin: formatDateTime(lastLoginMap[s.id]),
        }
      }),
      total: res.count ?? rows.length,
      limit,
      offset,
    }
  }

  async getStudentDetail(rawStudentId) {
    const studentId = Number(rawStudentId)
    if (!Number.isFinite(studentId) || studentId <= 0) return null

    if (this.mode === 'supabase') {
      return this.#getStudentDetailSupabase(studentId)
    }
    return this.#getStudentDetailMemory(studentId)
  }

  async #getStudentDetailMemory(studentId) {
    const student =
      this.studentStore?.students?.find((s) => s.id === studentId) ??
      this.gameStore?.students?.find((s) => s.id === studentId)
    if (!student) return null

    const school = this.studentStore?.schools?.find((sc) => sc.id === student.schoolId)
    const streams = this.missionStore?.store?.streams ?? this.gameStore?.streams ?? []
    const levels = this.missionStore?.store?.levels ?? this.gameStore?.levels ?? []
    const streamById = new Map(streams.map((s) => [s.id, s]))
    const levelById = new Map(levels.map((l) => [l.id, l]))

    const sessions = (this.gameStore?.gameSessions ?? [])
      .filter((g) => g.studentId === studentId)
      .sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))
      .slice(0, 25)
      .map((g) => ({
        id: g.id,
        sessionCode: g.sessionCode,
        streamId: g.streamId,
        streamName: streamById.get(g.streamId)?.name ?? `Stream #${g.streamId}`,
        levelId: g.levelId,
        levelNumber: levelById.get(g.levelId)?.number ?? g.levelId,
        levelName: levelById.get(g.levelId)?.name ?? `Level ${g.levelId}`,
        status: g.status,
        totalScore: g.totalScore ?? 0,
        result: g.result ?? null,
        startedAt: g.startedAt ? new Date(g.startedAt).toISOString() : null,
        completedAt: g.completedAt ? new Date(g.completedAt).toISOString() : null,
      }))

    const specialAccess = (this.gameStore?.specialAccess ?? [])
      .filter((g) => g.studentId === studentId && g.isActive !== false)
      .map((g) => ({
        id: g.id,
        streamId: g.streamId,
        streamName: streamById.get(g.streamId)?.name ?? `Stream #${g.streamId}`,
        levelId: g.levelId ?? null,
        levelName: g.levelId ? `Level ${levelById.get(g.levelId)?.number ?? g.levelId}` : 'All levels in stream',
        reason: g.reason ?? 'Exhibition coordinator grant',
        isActive: true,
        expiresAt: g.expiresAt ? new Date(g.expiresAt).toISOString() : null,
      }))

    const levelProgress = (this.gameStore?.studentLevelProgress ?? [])
      .filter((p) => p.studentId === studentId)
      .map((p) => ({
        streamId: p.streamId,
        levelId: p.levelId,
        bestScore: p.bestScore ?? 0,
        attempts: p.attempts ?? 0,
        isCompleted: Boolean(p.isCompleted),
      }))

    return {
      student: {
        id: student.id,
        initials: student.initials,
        name: student.fullName,
        school: school?.name ?? 'Exhibition Booth',
        grade: student.grade,
        kioskCode: student.loginCode ?? '—',
        status: student.status ?? 'active',
      },
      quizProfile: normalizeQuizProfile(student.quizProfile),
      specialAccess,
      sessions,
      levelProgress,
      streams: streams.map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        levels: levels
          .filter((l) => l.streamId === s.id)
          .sort((a, b) => a.number - b.number)
          .map((l) => ({ id: l.id, number: l.number, name: l.name })),
      })),
    }
  }

  async #getStudentDetailSupabase(studentId) {
    let sRes = await this.client.from('students').select('*').eq('id', studentId).maybeSingle()
    if (sRes.error) throw new Error(`getStudentDetail failed: ${sRes.error.message}`)
    const student = sRes.data
    if (!student) return null

    const [
      { data: school },
      { data: streams },
      { data: levels },
      { data: sessions },
      { data: grants },
      { data: levelProgress },
    ] = await Promise.all([
      student.school_id
        ? this.client.from('schools').select('id, name').eq('id', student.school_id).maybeSingle()
        : Promise.resolve({ data: null }),
      this.client.from('streams').select('id, slug, name, display_order').order('display_order', { ascending: true }),
      this.client.from('levels').select('id, stream_id, number, name').order('number', { ascending: true }),
      this.client
        .from('game_sessions')
        .select('id, session_code, stream_id, level_id, status, total_score, result, started_at, completed_at')
        .eq('student_id', studentId)
        .order('started_at', { ascending: false })
        .limit(25),
      this.client
        .from('special_access')
        .select('id, stream_id, level_id, reason, is_active, expires_at')
        .eq('student_id', studentId)
        .eq('is_active', true),
      this.client
        .from('student_level_progress')
        .select('stream_id, level_id, best_score, attempts, is_completed')
        .eq('student_id', studentId),
    ])

    const streamById = new Map((streams ?? []).map((s) => [s.id, s]))
    const levelById = new Map((levels ?? []).map((l) => [l.id, l]))

    return {
      student: {
        id: student.id,
        initials: student.initials,
        name: student.full_name,
        school: school?.name ?? '—',
        grade: student.grade,
        kioskCode: student.login_code ?? '—',
        status: student.status ?? 'active',
      },
      quizProfile: normalizeQuizProfile(student.quiz_profile),
      specialAccess: (grants ?? []).map((g) => ({
        id: g.id,
        streamId: g.stream_id,
        streamName: streamById.get(g.stream_id)?.name ?? `Stream #${g.stream_id}`,
        levelId: g.level_id ?? null,
        levelName: g.level_id ? `Level ${levelById.get(g.level_id)?.number ?? g.level_id}` : 'All levels in stream',
        reason: g.reason ?? 'Exhibition coordinator grant',
        isActive: g.is_active === true,
        expiresAt: g.expires_at ?? null,
      })),
      sessions: (sessions ?? []).map((g) => ({
        id: g.id,
        sessionCode: g.session_code,
        streamId: g.stream_id,
        streamName: streamById.get(g.stream_id)?.name ?? `Stream #${g.stream_id}`,
        levelId: g.level_id,
        levelNumber: levelById.get(g.level_id)?.number ?? g.level_id,
        levelName: levelById.get(g.level_id)?.name ?? `Level ${g.level_id}`,
        status: g.status,
        totalScore: g.total_score ?? 0,
        result: g.result ?? null,
        startedAt: g.started_at,
        completedAt: g.completed_at,
      })),
      levelProgress: (levelProgress ?? []).map((p) => ({
        streamId: p.stream_id,
        levelId: p.level_id,
        bestScore: p.best_score ?? 0,
        attempts: p.attempts ?? 0,
        isCompleted: Boolean(p.is_completed),
      })),
      streams: (streams ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        levels: (levels ?? [])
          .filter((l) => l.stream_id === s.id)
          .sort((a, b) => a.number - b.number)
          .map((l) => ({ id: l.id, number: l.number, name: l.name })),
      })),
    }
  }

  async updateStudentQuizProfile(rawStudentId, rawProfile) {
    const studentId = Number(rawStudentId)
    const normalized = normalizeQuizProfile(rawProfile)

    if (this.mode === 'supabase') {
      const { data, error } = await this.client
        .from('students')
        .update({ quiz_profile: normalized, updated_at: new Date().toISOString() })
        .eq('id', studentId)
        .select('id, quiz_profile')
        .maybeSingle()
      if (error) {
        if (String(error.message).includes('quiz_profile')) {
          throw new Error('Apply database migration 0013_v2_student_quiz_profile_and_find_word.sql before saving quiz accommodations.')
        }
        throw new Error(`updateStudentQuizProfile failed: ${error.message}`)
      }
      if (!data) return null
      return { quizProfile: normalizeQuizProfile(data.quiz_profile) }
    }

    const targets = [
      this.studentStore?.students?.find((s) => s.id === studentId),
      this.gameStore?.students?.find((s) => s.id === studentId),
    ].filter(Boolean)
    if (targets.length === 0) return null
    for (const s of targets) s.quizProfile = normalized
    return { quizProfile: normalized }
  }

  async grantSpecialAccess(rawStudentId, { streamId, levelId = null, reason = 'Exhibition coordinator unlock', expiresAt = null }, admin) {
    const studentId = Number(rawStudentId)
    const stid = Number(streamId)
    const lid = levelId !== null && levelId !== undefined && levelId !== '' ? Number(levelId) : null
    if (!Number.isFinite(studentId) || !Number.isFinite(stid)) {
      throw new Error('Invalid student or stream id.')
    }

    if (this.mode === 'supabase') {
      // Avoid unique constraint collision by checking existing active grant first
      let existingQuery = this.client
        .from('special_access')
        .select('id, stream_id, level_id, reason, is_active, expires_at')
        .eq('student_id', studentId)
        .eq('stream_id', stid)
        .eq('is_active', true)
      existingQuery = lid === null ? existingQuery.is('level_id', null) : existingQuery.eq('level_id', lid)
      const { data: existing } = await existingQuery.maybeSingle()
      if (existing) {
        return {
          grant: {
            id: existing.id,
            streamId: existing.stream_id,
            levelId: existing.level_id,
            reason: existing.reason,
            isActive: true,
            expiresAt: existing.expires_at,
          },
        }
      }

      const { data, error } = await this.client
        .from('special_access')
        .insert({
          student_id: studentId,
          stream_id: stid,
          level_id: lid,
          granted_by: maybeUuid(admin?.id),
          reason: String(reason || `Granted by ${admin?.displayName ?? 'Admin'}`).slice(0, 200),
          expires_at: expiresAt ?? null,
          is_active: true,
        })
        .select('id, stream_id, level_id, reason, is_active, expires_at')
        .single()
      if (error) throw new Error(`grantSpecialAccess failed: ${error.message}`)
      return {
        grant: {
          id: data.id,
          streamId: data.stream_id,
          levelId: data.level_id,
          reason: data.reason,
          isActive: data.is_active === true,
          expiresAt: data.expires_at,
        },
      }
    }

    const list = this.gameStore?.specialAccess ?? []
    const existing = list.find(
      (g) => g.studentId === studentId && g.streamId === stid && (g.levelId ?? null) === lid && g.isActive === true
    )
    if (existing) return { grant: existing }

    const grant = {
      id: list.length + 1,
      studentId,
      streamId: stid,
      levelId: lid,
      reason: String(reason || `Granted by ${admin?.displayName ?? 'Admin'}`).slice(0, 200),
      isActive: true,
      expiresAt: expiresAt ? new Date(expiresAt).valueOf() : null,
    }
    this.gameStore?.specialAccess?.push(grant)
    this.missionStore?.store?.specialAccess?.push(grant)
    return { grant }
  }

  async revokeSpecialAccess(rawStudentId, rawGrantId) {
    const studentId = Number(rawStudentId)
    const grantId = Number(rawGrantId)
    if (this.mode === 'supabase') {
      const { error } = await this.client
        .from('special_access')
        .update({ is_active: false })
        .eq('id', grantId)
        .eq('student_id', studentId)
      if (error) throw new Error(`revokeSpecialAccess failed: ${error.message}`)
      return { revoked: true }
    }

    for (const store of [this.gameStore, this.missionStore?.store]) {
      const row = store?.specialAccess?.find((g) => g.id === grantId && g.studentId === studentId)
      if (row) row.isActive = false
    }
    return { revoked: true }
  }

  async abandonStudentSession(rawStudentId, rawSessionId) {
    const studentId = Number(rawStudentId)
    const sessionId = Number(rawSessionId)
    if (this.mode === 'supabase') {
      const { data, error } = await this.client
        .from('game_sessions')
        .update({ status: 'abandoned', updated_at: new Date().toISOString() })
        .eq('id', sessionId)
        .eq('student_id', studentId)
        .eq('status', 'active')
        .select('id, status')
        .maybeSingle()
      if (error) throw new Error(`abandonStudentSession failed: ${error.message}`)
      this.invalidateCache('progress')
      return { session: data }
    }

    const session = (this.gameStore?.gameSessions ?? []).find(
      (s) => s.id === sessionId && s.studentId === studentId
    )
    if (session && session.status === 'active') session.status = 'abandoned'
    this.invalidateCache('progress')
    return { session }
  }

  async resetStudentQuizData(rawStudentId, { scope = 'all' } = {}) {
    const studentId = Number(rawStudentId)
    if (!Number.isFinite(studentId) || studentId <= 0) {
      throw new Error('Invalid student id.')
    }

    if (this.mode === 'supabase') {
      if (scope === 'all' || scope === 'sessions') {
        await this.client.from('scores').delete().eq('student_id', studentId)
        await this.client.from('game_sessions').delete().eq('student_id', studentId)
      }
      if (scope === 'all' || scope === 'progression') {
        await this.client.from('student_level_progress').delete().eq('student_id', studentId)
        await this.client.from('student_progress').delete().eq('student_id', studentId)
        await this.client.from('leaderboard_entries').delete().eq('student_id', studentId)
      }
      this.invalidateCache()
      return { reset: true, scope }
    }

    if (scope === 'all' || scope === 'sessions') {
      const removedIds = new Set(
        (this.gameStore?.gameSessions ?? []).filter((s) => s.studentId === studentId).map((s) => s.id)
      )
      if (this.gameStore) {
        this.gameStore.gameSessions = this.gameStore.gameSessions.filter((s) => s.studentId !== studentId)
        this.gameStore.rounds = this.gameStore.rounds.filter((r) => !removedIds.has(r.sessionId))
        this.gameStore.answers = this.gameStore.answers.filter((a) => !removedIds.has(a.sessionId))
        this.gameStore.scores = this.gameStore.scores.filter((sc) => sc.studentId !== studentId)
      }
    }
    if (scope === 'all' || scope === 'progression') {
      if (this.gameStore) {
        this.gameStore.studentProgress = this.gameStore.studentProgress.filter((p) => p.studentId !== studentId)
        this.gameStore.studentLevelProgress = this.gameStore.studentLevelProgress.filter((p) => p.studentId !== studentId)
      }
      if (this.missionStore?.store) {
        this.missionStore.store.streamProgress = (this.missionStore.store.streamProgress ?? []).filter((p) => p.studentId !== studentId)
        this.missionStore.store.levelProgress = (this.missionStore.store.levelProgress ?? []).filter((p) => p.studentId !== studentId)
      }
      if (this.leaderboardStore) {
        this.leaderboardStore.entries = (this.leaderboardStore.entries ?? []).filter((e) => e.studentId !== studentId)
      }
    }
    this.invalidateCache()
    return { reset: true, scope }
  }

  // ---------------------------------------------------------------------------
  // Overview Pages (Progress, Leaderboards, Achievements, Settings)
  // ---------------------------------------------------------------------------

  async getProgressOverview() {
    return this.#cached('progress', 15_000, async () => {
      if (this.mode === 'supabase') {
        const [{ data: streams, error: sErr }, { data: sessions, error: sessErr }] = await Promise.all([
          this.client.from('streams').select('id, slug, name, theme_color').order('display_order', { ascending: true }),
          this.client.from('game_sessions').select('id, student_id, stream_id, status, total_score, result').limit(1000),
        ])
        if (sErr) throw new Error(sErr.message)
        if (sessErr) throw new Error(sessErr.message)
        return this.#shapeProgress(streams ?? [], sessions ?? [])
      }
      const streams = this.missionStore?.store?.streams ?? this.gameStore?.streams ?? []
      const sessions = (this.gameStore?.gameSessions ?? []).map((s) => ({
        id: s.id,
        student_id: s.studentId,
        stream_id: s.streamId,
        status: s.status,
        total_score: s.totalScore,
        result: s.result,
      }))
      return this.#shapeProgress(streams, sessions)
    })
  }

  #shapeProgress(streams, sessions) {
    const byStream = streams.map((stream) => {
      const streamSessions = sessions.filter((s) => s.stream_id === stream.id)
      const completed = streamSessions.filter((s) => s.status === 'completed')
      const passed = completed.filter((s) => s.result === 'passed')
      const avgScore = completed.length
        ? Math.round(completed.reduce((sum, s) => sum + (s.total_score ?? 0), 0) / completed.length)
        : 0
      return {
        id: stream.id,
        slug: stream.slug,
        name: stream.name,
        color: stream.theme_color || stream.themeColor || '#2dd4bf',
        missions: streamSessions.length,
        completed: completed.length,
        passRate: completed.length ? Math.round((passed.length / completed.length) * 100) : 0,
        avgScore,
        activeStudents: new Set(streamSessions.map((s) => s.student_id)).size,
      }
    })
    const completedSessions = sessions.filter((s) => s.status === 'completed')
    return {
      streams: byStream,
      distribution: buildScoreBuckets(completedSessions),
      totals: {
        missions: sessions.length,
        completed: completedSessions.length,
        activeStudents: new Set(sessions.map((s) => s.student_id)).size,
      },
    }
  }

  async getLeaderboardOverview() {
    return this.#cached('leaderboards', 15_000, async () => {
      if (this.mode === 'supabase') {
        const [{ data: streams, error: sErr }, { data: entries, error: eErr }] = await Promise.all([
          this.client.from('streams').select('id, slug, name, theme_color').order('display_order', { ascending: true }),
          this.client
            .from('leaderboard_entries')
            .select('id, student_id, stream_id, score, completion_time_ms, achieved_at, display_name')
            .order('score', { ascending: false })
            .limit(200),
        ])
        if (sErr) throw new Error(sErr.message)
        if (eErr) throw new Error(eErr.message)
        return this.#shapeLeaderboards(streams ?? [], entries ?? [])
      }
      const streams = this.missionStore?.store?.streams ?? this.gameStore?.streams ?? []
      const entries = (this.leaderboardStore?.entries ?? []).map((e) => ({
        id: e.id,
        student_id: e.studentId,
        stream_id: e.streamId,
        score: e.score,
        completion_time_ms: e.completionTimeMs,
        achieved_at: e.achievedAt,
        display_name: e.displayName,
      }))
      return this.#shapeLeaderboards(streams, entries)
    })
  }

  #shapeLeaderboards(streams, entries) {
    const streamById = new Map(streams.map((s) => [s.id, s]))
    const topOverall = [...entries]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((e) => ({ ...e, streamName: streamById.get(e.stream_id)?.name ?? 'Unknown' }))
    const byStream = streams.map((stream) => {
      const streamEntries = entries.filter((e) => e.stream_id === stream.id)
      return {
        id: stream.id,
        name: stream.name,
        color: stream.theme_color || stream.themeColor || '#2dd4bf',
        entries: streamEntries.length,
        topScore: streamEntries.reduce((max, e) => Math.max(max, e.score), 0),
      }
    })
    return { topOverall, byStream, totalEntries: entries.length }
  }

  async getAchievementsOverview() {
    return this.#cached('achievements', 15_000, async () => {
      if (this.mode === 'supabase') {
        const [{ data: certs }, { data: sb }, { data: catalog }, { data: students }] = await Promise.all([
          this.client
            .from('certificates')
            .select('id, certificate_code, student_id, stream_id, title, earned_at, revoked')
            .order('earned_at', { ascending: false })
            .limit(50),
          this.client
            .from('student_badges')
            .select('id, student_id, badge_id, awarded_at')
            .order('awarded_at', { ascending: false })
            .limit(50),
          this.client.from('badges').select('id, slug, name, description, icon'),
          this.client.from('students').select('id, full_name').limit(200),
        ])
        const nameById = new Map((students ?? []).map((s) => [s.id, s.full_name]))
        const badgeById = new Map((catalog ?? []).map((b) => [b.id, b]))
        const certificates = (certs ?? []).map((c) => ({
          ...c,
          studentName: nameById.get(c.student_id) ?? `Student #${c.student_id}`,
        }))
        const badgeAwards = (sb ?? []).map((row) => ({
          ...row,
          studentName: nameById.get(row.student_id) ?? `Student #${row.student_id}`,
          badgeName: badgeById.get(row.badge_id)?.name ?? 'Badge',
          badgeIcon: badgeById.get(row.badge_id)?.icon ?? '🏅',
        }))
        return {
          certificates,
          badgeAwards,
          badgeCatalog: catalog ?? [],
          totals: { certificates: certificates.length, badgeAwards: badgeAwards.length },
        }
      }

      const students = [...(this.studentStore?.students ?? []), ...(this.gameStore?.students ?? [])]
      const nameById = new Map(students.map((s) => [s.id, s.fullName]))
      const catalog = this.achievementsStore?.badges ?? []
      const badgeById = new Map(catalog.map((b) => [b.id, b]))
      const certificates = (this.achievementsStore?.certificates ?? []).map((c) => ({
        id: c.id,
        certificate_code: c.certificateCode,
        student_id: c.studentId,
        stream_id: c.streamId,
        title: c.title,
        earned_at: c.earnedAt ? new Date(c.earnedAt).toISOString() : null,
        revoked: Boolean(c.revoked),
        studentName: nameById.get(c.studentId) ?? `Student #${c.studentId}`,
      }))
      const badgeAwards = (this.achievementsStore?.studentBadges ?? []).map((sb) => ({
        id: sb.id,
        student_id: sb.studentId,
        badge_id: sb.badgeId,
        awarded_at: sb.awardedAt ? new Date(sb.awardedAt).toISOString() : null,
        studentName: nameById.get(sb.studentId) ?? `Student #${sb.studentId}`,
        badgeName: badgeById.get(sb.badgeId)?.name ?? 'Badge',
        badgeIcon: badgeById.get(sb.badgeId)?.icon ?? '🏅',
      }))
      return {
        certificates,
        badgeAwards,
        badgeCatalog: catalog,
        totals: { certificates: certificates.length, badgeAwards: badgeAwards.length },
      }
    })
  }

  async verifyCertificate(rawCode) {
    const code = String(rawCode ?? '').trim().toUpperCase()
    if (!code) return null

    if (this.mode === 'supabase') {
      const { data: cert, error } = await this.client
        .from('certificates')
        .select('certificate_code, student_id, stream_id, title, earned_at, revoked')
        .eq('certificate_code', code)
        .maybeSingle()
      if (error) throw new Error(error.message)
      if (!cert) return { code, found: false }
      const [{ data: student }, { data: stream }] = await Promise.all([
        this.client.from('students').select('full_name').eq('id', cert.student_id).maybeSingle(),
        this.client.from('streams').select('name').eq('id', cert.stream_id).maybeSingle(),
      ])
      return {
        code: cert.certificate_code,
        found: true,
        valid: !cert.revoked,
        studentName: student?.full_name ?? `Student #${cert.student_id}`,
        stream: stream?.name ?? cert.title,
        issuedAt: cert.earned_at ? new Date(cert.earned_at).toLocaleDateString() : '—',
      }
    }

    const cert = (this.achievementsStore?.certificates ?? []).find(
      (c) => String(c.certificateCode ?? '').toUpperCase() === code
    )
    if (!cert) return { code, found: false }
    const student =
      this.studentStore?.students?.find((s) => s.id === cert.studentId) ??
      this.gameStore?.students?.find((s) => s.id === cert.studentId)
    const stream = (this.missionStore?.store?.streams ?? this.gameStore?.streams ?? []).find(
      (s) => s.id === cert.streamId
    )
    return {
      code: cert.certificateCode,
      found: true,
      valid: !cert.revoked,
      studentName: student?.fullName ?? `Student #${cert.studentId}`,
      stream: stream?.name ?? cert.title,
      issuedAt: cert.earnedAt ? new Date(cert.earnedAt).toLocaleDateString() : '—',
    }
  }

  // ---------------------------------------------------------------------------
  // Runtime Game & Exhibition Settings
  // ---------------------------------------------------------------------------

  async getSettings() {
    return this.#cached('settings', 15_000, async () => {
      const merged = { ...DEFAULT_ADMIN_SETTINGS }
      if (this.mode === 'supabase') {
        const { data, error } = await this.client
          .from('game_settings')
          .select('key, value')
          .in('key', Object.keys(DEFAULT_ADMIN_SETTINGS))
        if (error) throw new Error(error.message)
        for (const row of data ?? []) {
          merged[row.key] = row.value
        }
      } else {
        for (const row of this.gameStore?.settings ?? []) {
          if (row.key in merged) merged[row.key] = row.value
        }
        for (const row of this.studentStore?.settings ?? []) {
          if (row.key in merged) merged[row.key] = row.value
        }
      }
      const runtimeMode = this.runtimeInfo?.getStatus?.()?.mode ?? this.mode
      return {
        settings: merged,
        mode: this.mode,
        runtime: {
          mode: runtimeMode,
          freePlanGuardrails: true,
        },
      }
    })
  }

  async updateSettings(patch = {}, admin) {
    const allowedKeys = Object.keys(DEFAULT_ADMIN_SETTINGS)
    const entries = []

    for (const key of allowedKeys) {
      if (!(key in patch)) continue
      let val = patch[key]
      if (key.startsWith('exhibition.')) {
        val = Boolean(val)
      } else {
        const num = Number(val)
        if (!Number.isFinite(num) || num < 0) continue
        if (key === 'session.questions_per_session') val = Math.max(1, Math.min(10, Math.round(num)))
        else if (key === 'scoring.pass_threshold') val = Math.max(0, Math.min(300, Math.round(num)))
        else if (key === 'auth.session_ttl_seconds') val = Math.max(300, Math.min(86400, Math.round(num)))
        else val = Math.max(0, Math.min(50, Math.round(num)))
      }
      entries.push({ key, value: val })
    }

    if (this.mode === 'supabase') {
      const nowIso = new Date().toISOString()
      const upserts = entries.map((e) => ({
        key: e.key,
        value: e.value,
        updated_by: maybeUuid(admin?.id),
        updated_at: nowIso,
      }))
      if (upserts.length > 0) {
        const { error } = await this.client.from('game_settings').upsert(upserts, { onConflict: 'key' })
        if (error) throw new Error(error.message)
      }
    } else {
      const upsertInto = (arr) => {
        if (!Array.isArray(arr)) return
        for (const e of entries) {
          const idx = arr.findIndex((r) => r.key === e.key)
          if (idx >= 0) arr[idx].value = e.value
          else arr.push({ key: e.key, value: e.value })
        }
      }
      upsertInto(this.gameStore?.settings)
      upsertInto(this.studentStore?.settings)
    }

    this.invalidateCache('settings')
    return this.getSettings()
  }

  // ---------------------------------------------------------------------------
  // Supabase Connection & Question Pool Diagnostics (on-demand, 15s cached)
  // ---------------------------------------------------------------------------

  async getDiagnostics({ force = false } = {}) {
    if (force) {
      this.invalidateCache('diagnostics')
      if (this.runtimeInfo?.reconnect) {
        await this.runtimeInfo.reconnect().catch(() => null)
      }
    }

    return this.#cached('diagnostics', 15_000, async () => {
      const runtimeStatus = this.runtimeInfo?.getStatus?.() ?? null
      const env = runtimeStatus?.env ?? {
        hasSupabaseUrl: Boolean(process.env.SUPABASE_URL),
        hasViteSupabaseUrl: Boolean(process.env.VITE_SUPABASE_URL),
        hasServiceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY),
        hasAnonKey: Boolean(process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY),
      }

      let activeClient = this.client
      if (!activeClient && runtimeStatus?.mode === 'supabase') {
        activeClient = await getSupabaseServerClient().catch(() => null)
      }

      if (activeClient) {
        return this.#collectSupabaseDiagnostics(activeClient, { runtimeStatus, env })
      }
      return this.#collectMemoryDiagnostics({ runtimeStatus, env })
    })
  }

  async #collectSupabaseDiagnostics(client, { runtimeStatus, env }) {
    const [streamsRes, levelsRes, actRes, quizProfRes, metaRes, settingsRes, questionsRes] =
      await Promise.all([
        client.from('streams').select('id, slug, name, display_order').order('display_order', { ascending: true }),
        client.from('levels').select('id, stream_id, number, name').order('number', { ascending: true }),
        client.from('activity_types').select('id, slug, is_active'),
        client.from('students').select('id, quiz_profile').limit(1),
        client.from('questions').select('id, meta').limit(1),
        client.from('game_settings').select('key').limit(1),
        client.from('questions').select('id, stream_id, level_id, status, activity_types(slug)'),
      ])

    const streams = streamsRes.error ? [] : (streamsRes.data ?? [])
    const levels = levelsRes.error ? [] : (levelsRes.data ?? [])
    const activityTypes = actRes.error ? [] : (actRes.data ?? [])
    const findWordRow = activityTypes.find((a) => a.slug === 'find-word')
    const diagramLabelRow = activityTypes.find((a) => a.slug === 'diagram-label')
    const equationBalanceRow = activityTypes.find((a) => a.slug === 'equation-balance')

    const schema = {
      streams: !streamsRes.error && streams.length > 0,
      levels: !levelsRes.error && levels.length > 0,
      activityTypes: !actRes.error && activityTypes.length > 0,
      findWordActive: Boolean(findWordRow && findWordRow.is_active !== false),
      diagramAndEquationActive: Boolean(
        diagramLabelRow &&
          diagramLabelRow.is_active !== false &&
          equationBalanceRow &&
          equationBalanceRow.is_active !== false
      ),
      quizProfileColumn: !quizProfRes.error,
      questionsMetaColumn: !metaRes.error,
      gameSettings: !settingsRes.error,
      missingNotes: [],
    }
    if (!schema.streams) schema.missingNotes.push('Missing or empty streams table (migrations 0001–0002).')
    if (!schema.levels) schema.missingNotes.push('Missing or empty levels table (migrations 0001–0002).')
    if (!schema.findWordActive) schema.missingNotes.push('Activity type "find-word" is missing or inactive (migration 0013).')
    if (!schema.diagramAndEquationActive) schema.missingNotes.push('Activity types "diagram-label" / "equation-balance" are missing (run migration 0014_v2_diagram_label_and_equation_balance.sql).')
    if (!schema.quizProfileColumn) schema.missingNotes.push('Column students.quiz_profile is missing (migration 0013).')
    if (!schema.questionsMetaColumn) schema.missingNotes.push('Column questions.meta is missing (migration 0004).')
    if (!schema.gameSettings) schema.missingNotes.push('Table game_settings is unavailable (migration 0001).')

    const questionRows = questionsRes.error
      ? []
      : (questionsRes.data ?? []).map((q) => ({
          streamId: q.stream_id,
          levelId: q.level_id,
          status: q.status,
          activityType: q.activity_types?.slug ?? null,
        }))

    const questionPool = this.#shapeQuestionMatrix(streams, levels, questionRows)
    const recommendations = this.#buildDiagnosticRecommendations({
      mode: runtimeStatus?.mode ?? 'supabase',
      env,
      lastError: runtimeStatus?.lastError ?? (questionsRes.error ? questionsRes.error.message : null),
      schema,
      questionPool,
    })

    return {
      checkedAt: new Date().toISOString(),
      connection: {
        mode: runtimeStatus?.mode ?? 'supabase',
        serviceMode: this.mode,
        lastAttemptAt: runtimeStatus?.lastAttemptAt ?? null,
        lastConnectedAt: runtimeStatus?.lastConnectedAt ?? null,
        lastError: runtimeStatus?.lastError ?? (questionsRes.error ? questionsRes.error.message : null),
        latencyMs: runtimeStatus?.latencyMs ?? null,
      },
      env,
      schema,
      questionPool,
      recommendations,
    }
  }

  #collectMemoryDiagnostics({ runtimeStatus, env }) {
    const streams = this.missionStore?.store?.streams ?? this.gameStore?.streams ?? []
    const levels = this.missionStore?.store?.levels ?? this.gameStore?.levels ?? []
    const actTypes = this.gameStore?.activityTypes ?? []
    const questions = (this.gameStore?.questions ?? []).map((q) => ({
      streamId: q.streamId ?? q.stream_id,
      levelId: q.levelId ?? q.level_id,
      status: q.status ?? 'published',
      activityType:
        q.activityType ??
        actTypes.find((a) => a.id === (q.activityTypeId ?? q.activity_type_id))?.slug ??
        null,
    }))

    const schema = {
      streams: streams.length > 0,
      levels: levels.length > 0,
      activityTypes: actTypes.length > 0,
      findWordActive: actTypes.some((a) => a.slug === 'find-word' && a.isActive !== false),
      diagramAndEquationActive:
        actTypes.some((a) => a.slug === 'diagram-label' && a.isActive !== false) &&
        actTypes.some((a) => a.slug === 'equation-balance' && a.isActive !== false),
      quizProfileColumn: true,
      questionsMetaColumn: true,
      gameSettings: true,
      missingNotes: [],
    }
    const questionPool = this.#shapeQuestionMatrix(streams, levels, questions)
    const recommendations = this.#buildDiagnosticRecommendations({
      mode: runtimeStatus?.mode ?? 'demo',
      env,
      lastError: runtimeStatus?.lastError ?? null,
      schema,
      questionPool,
    })

    return {
      checkedAt: new Date().toISOString(),
      connection: {
        mode: runtimeStatus?.mode ?? 'demo',
        serviceMode: this.mode,
        lastAttemptAt: runtimeStatus?.lastAttemptAt ?? null,
        lastConnectedAt: runtimeStatus?.lastConnectedAt ?? null,
        lastError: runtimeStatus?.lastError ?? null,
        latencyMs: runtimeStatus?.latencyMs ?? null,
      },
      env,
      schema,
      questionPool,
      recommendations,
    }
  }

  #shapeQuestionMatrix(streams, levels, questionRows) {
    let totalPublished = 0
    let totalDraft = 0
    let totalArchived = 0
    let unsupportedPublishedCount = 0

    const publishedByLevel = new Map()
    for (const q of questionRows) {
      if (q.status === 'published') {
        totalPublished += 1
        if (q.activityType && !SUPPORTED_ACTIVITY_SLUGS.has(q.activityType)) {
          unsupportedPublishedCount += 1
        } else {
          publishedByLevel.set(q.levelId, (publishedByLevel.get(q.levelId) ?? 0) + 1)
        }
      } else if (q.status === 'draft') {
        totalDraft += 1
      } else if (q.status === 'archived') {
        totalArchived += 1
      }
    }

    const matrixStreams = streams.map((s) => {
      const sLevels = levels
        .filter((l) => (l.streamId ?? l.stream_id) === s.id)
        .sort((a, b) => a.number - b.number)
        .map((l) => ({
          levelId: l.id,
          number: l.number,
          count: publishedByLevel.get(l.id) ?? 0,
        }))
      return {
        id: s.id,
        slug: s.slug,
        name: s.name,
        publishedTotal: sLevels.reduce((sum, l) => sum + l.count, 0),
        levels: sLevels,
      }
    })

    return {
      totalPublished,
      totalDraft,
      totalArchived,
      unsupportedPublishedCount,
      streams: matrixStreams,
    }
  }

  #buildDiagnosticRecommendations({ mode, env, lastError, schema, questionPool }) {
    const out = []
    if (mode !== 'supabase') {
      if (!env.hasSupabaseUrl && !env.hasViteSupabaseUrl) {
        out.push('Add SUPABASE_URL (or VITE_SUPABASE_URL) in AI Studio Secrets so the server can reach Supabase.')
      }
      if (!env.hasServiceRoleKey) {
        out.push('Add SUPABASE_SERVICE_ROLE_KEY in AI Studio Secrets so the server bypasses RLS for questions and admin console data.')
      }
      if ((env.hasSupabaseUrl || env.hasViteSupabaseUrl) && env.hasServiceRoleKey && lastError) {
        out.push(`Server credentials are present, but Supabase failed to connect (${lastError}). Click "Run Connection Check" after verifying your Supabase project is active.`)
      }
    }
    for (const note of schema.missingNotes) out.push(note)
    if (questionPool.totalPublished === 0) {
      out.push('Zero published questions found. Run the question seed pack SQL or publish draft questions in Question Bank.')
    }
    if (questionPool.unsupportedPublishedCount > 0) {
      out.push(`${questionPool.unsupportedPublishedCount} published question(s) use legacy/unregistered activity types and are automatically skipped during student rounds.`)
    }
    const sparseLevels = questionPool.streams.flatMap((s) =>
      s.levels.filter((l) => l.count < 3).map((l) => `${s.name} L${l.number} (${l.count})`)
    )
    if (sparseLevels.length > 0 && questionPool.totalPublished > 0) {
      out.push(`Levels below 3 published questions fall back to same-stream sibling levels: ${sparseLevels.slice(0, 6).join(', ')}${sparseLevels.length > 6 ? '…' : ''}.`)
    }
    if (out.length === 0) {
      out.push('Supabase connection, schema migrations, and published question pools look healthy across all streams.')
    }
    return out
  }
}

export default { AdminConsoleService, DEFAULT_ADMIN_SETTINGS, SCORE_BUCKETS }
