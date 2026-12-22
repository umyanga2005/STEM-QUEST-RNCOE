/**
 * Admin — Hono API (Task 5.9 + v2.0.0 Exhibition Console).
 *
 * Thin transport over AdminService, StaffAuthService, QuestionService,
 * MediaService, and AdminConsoleService. Supports BOTH Supabase Auth bearer
 * tokens and built-in HttpOnly-cookie / Bearer exhibition staff logins.
 */

import { Hono } from 'hono'
import { AdminError, adminError } from '../errors.js'
import { createAdminQuestionsApi } from '../questions/api/server.js'
import {
  parseStaffCookie,
  formatStaffCookie,
  formatClearStaffCookie,
} from '../auth/staff-auth-service.js'

const TOKEN_HEADER_RE = /^Bearer\s+(.+)$/i

export function bearerToken(c) {
  const header = c.req.header('authorization') ?? ''
  const match = TOKEN_HEADER_RE.exec(header)
  if (match) return match[1]
  return parseStaffCookie(c.req.header('cookie') ?? '')
}

export function statusByCode(code) {
  if (code === 'ADMIN_UNAUTHENTICATED' || code === 'ADMIN_INVALID_TOKEN') return 401
  if (code === 'ADMIN_FORBIDDEN') return 403
  return 500
}

function canManageStudents(admin) {
  return admin && ['superadmin', 'super_admin', 'coordinator', 'admin'].includes(admin.role)
}

function isSuperAdmin(admin) {
  return admin && (admin.role === 'superadmin' || admin.role === 'super_admin')
}

export function requireAdmin(adminService) {
  return async (c, next) => {
    const token = bearerToken(c)
    if (!token) throw adminError.unauthenticated('missing bearer token')
    const admin = await adminService.resolveAdmin(token)
    c.set('admin', admin)
    await next()
  }
}

function cookieOptsForContext(c) {
  const proto = String(c.req.header('x-forwarded-proto') ?? '').toLowerCase()
  const origin = String(c.req.header('origin') ?? '').toLowerCase()
  const referer = String(c.req.header('referer') ?? '').toLowerCase()
  const appUrl = String(process.env.APP_URL ?? '').toLowerCase()
  const isHttps =
    proto.includes('https') ||
    origin.startsWith('https://') ||
    referer.startsWith('https://') ||
    appUrl.startsWith('https://')
  return { secure: isHttps, sameSiteNone: isHttps }
}

export function createAdminApi({
  adminService,
  questionService = null,
  mediaService = null,
  staffAuthService = null,
  consoleService = null,
}) {
  const app = new Hono({ strict: false })

  // Public staff auth endpoints (before requireAdmin)
  app.get('/api/admin/auth/status', async (c) => {
    const tok = bearerToken(c)
    const hasSession = tok
      ? await adminService.resolveAdmin(tok).then(() => true, () => false)
      : false
    if (!staffAuthService) {
      return c.json({
        available: false,
        needsSetup: false,
        roles: [],
        supabaseAvailable: Boolean(adminService?.supabaseClient),
        hasSession,
      })
    }
    return c.json({
      ...(await staffAuthService.getPublicStatus()),
      hasSession,
    })
  })

  app.post('/api/admin/auth/setup', async (c) => {
    if (!staffAuthService) {
      return c.json({ error: { code: 'ADMIN_UNAVAILABLE', message: 'Staff auth is disabled.' } }, 503)
    }
    const body = await c.req.json().catch(() => ({}))
    const res = await staffAuthService.setupInitialSuperAdmin(body ?? {})
    if (res.error) {
      return c.json({ error: { code: 'ADMIN_VALIDATION', message: res.error } }, 400)
    }
    c.header('Set-Cookie', formatStaffCookie(res.token, cookieOptsForContext(c)))
    return c.json({ admin: res.admin, token: res.token }, 201)
  })

  app.post('/api/admin/auth/login', async (c) => {
    if (!staffAuthService) {
      return c.json({ error: { code: 'ADMIN_UNAVAILABLE', message: 'Staff auth is disabled.' } }, 503)
    }
    const body = await c.req.json().catch(() => ({}))
    const res = await staffAuthService.login({
      username: body?.username,
      password: body?.password,
    })
    c.header('Set-Cookie', formatStaffCookie(res.token, cookieOptsForContext(c)))
    return c.json({ admin: res.admin, token: res.token })
  })

  app.post('/api/admin/auth/logout', (c) => {
    c.header('Set-Cookie', formatClearStaffCookie(cookieOptsForContext(c)))
    return c.json({ ok: true })
  })

  // Protected admin routes
  app.use('/api/admin/*', requireAdmin(adminService))

  app.get('/api/admin/me', (c) => {
    const admin = c.get('admin')
    return c.json({ admin })
  })

  // Staff role management (Super Admin only)
  app.get('/api/admin/staff', async (c) => {
    const admin = c.get('admin')
    if (!isSuperAdmin(admin)) throw adminError.forbidden('Only Super Admins can view staff accounts.')
    if (!staffAuthService) return c.json({ staff: [] })
    return c.json({ staff: await staffAuthService.listStaff() })
  })

  app.post('/api/admin/staff', async (c) => {
    const admin = c.get('admin')
    if (!isSuperAdmin(admin)) throw adminError.forbidden('Only Super Admins can create staff accounts.')
    if (!staffAuthService) return c.json({ error: { message: 'Staff auth unavailable.' } }, 503)
    const body = await c.req.json().catch(() => ({}))
    const res = await staffAuthService.createStaff(body ?? {})
    if (res.error) return c.json({ error: { code: 'ADMIN_VALIDATION', message: res.error } }, 400)
    return c.json(res, 201)
  })

  app.put('/api/admin/staff/:id', async (c) => {
    const admin = c.get('admin')
    if (!isSuperAdmin(admin)) throw adminError.forbidden('Only Super Admins can update staff accounts.')
    if (!staffAuthService) return c.json({ error: { message: 'Staff auth unavailable.' } }, 503)
    const body = await c.req.json().catch(() => ({}))
    const res = await staffAuthService.updateStaff(c.req.param('id'), body ?? {})
    if (res.error) return c.json({ error: { code: 'ADMIN_VALIDATION', message: res.error } }, res.status || 400)
    return c.json(res)
  })

  app.delete('/api/admin/staff/:id', async (c) => {
    const admin = c.get('admin')
    if (!isSuperAdmin(admin)) throw adminError.forbidden('Only Super Admins can remove staff accounts.')
    if (!staffAuthService) return c.json({ error: { message: 'Staff auth unavailable.' } }, 503)
    const res = await staffAuthService.deleteStaff(c.req.param('id'), admin.id)
    if (res.error) return c.json({ error: { code: 'ADMIN_VALIDATION', message: res.error } }, res.status || 400)
    return c.json(res)
  })

  if (consoleService) {
    app.get('/api/admin/students', async (c) => {
      const q = c.req.query('q') ?? ''
      const limit = c.req.query('limit')
      const offset = c.req.query('offset')
      return c.json(await consoleService.listStudents({ q, limit, offset }))
    })

    app.get('/api/admin/students/:id', async (c) => {
      const detail = await consoleService.getStudentDetail(c.req.param('id'))
      if (!detail) return c.json({ error: { code: 'ADMIN_NOT_FOUND', message: 'Student not found.' } }, 404)
      return c.json(detail)
    })

    app.put('/api/admin/students/:id/quiz-profile', async (c) => {
      const admin = c.get('admin')
      if (!canManageStudents(admin)) {
        throw adminError.forbidden('Reviewer role cannot modify student quiz profiles.')
      }
      const body = await c.req.json().catch(() => ({}))
      const result = await consoleService.updateStudentQuizProfile(c.req.param('id'), body?.quizProfile ?? body, admin)
      if (!result) return c.json({ error: { code: 'ADMIN_NOT_FOUND', message: 'Student not found.' } }, 404)
      return c.json(result)
    })

    app.post('/api/admin/students/:id/special-access', async (c) => {
      const admin = c.get('admin')
      if (!canManageStudents(admin)) {
        throw adminError.forbidden('Reviewer role cannot grant level access.')
      }
      const body = await c.req.json().catch(() => ({}))
      return c.json(await consoleService.grantSpecialAccess(c.req.param('id'), body ?? {}, admin), 201)
    })

    app.delete('/api/admin/students/:id/special-access/:grantId', async (c) => {
      const admin = c.get('admin')
      if (!canManageStudents(admin)) {
        throw adminError.forbidden('Reviewer role cannot revoke level access.')
      }
      return c.json(await consoleService.revokeSpecialAccess(c.req.param('id'), c.req.param('grantId')))
    })

    app.post('/api/admin/students/:id/sessions/:sessionId/abandon', async (c) => {
      const admin = c.get('admin')
      if (!canManageStudents(admin)) {
        throw adminError.forbidden('Reviewer role cannot abandon student sessions.')
      }
      return c.json(await consoleService.abandonStudentSession(c.req.param('id'), c.req.param('sessionId')))
    })

    app.post('/api/admin/students/:id/reset', async (c) => {
      const admin = c.get('admin')
      if (!canManageStudents(admin)) {
        throw adminError.forbidden('Reviewer role cannot reset student quiz data.')
      }
      const body = await c.req.json().catch(() => ({}))
      return c.json(await consoleService.resetStudentQuizData(c.req.param('id'), { scope: body?.scope ?? 'all' }))
    })

    app.get('/api/admin/progress', async (c) => c.json(await consoleService.getProgressOverview()))
    app.get('/api/admin/leaderboards', async (c) => c.json(await consoleService.getLeaderboardOverview()))
    app.get('/api/admin/achievements', async (c) => c.json(await consoleService.getAchievementsOverview()))
    app.post('/api/admin/achievements/verify', async (c) => {
      const body = await c.req.json().catch(() => ({}))
      return c.json({ result: await consoleService.verifyCertificate(body?.code ?? '') })
    })

    app.get('/api/admin/settings', async (c) => c.json(await consoleService.getSettings()))
    app.get('/api/admin/diagnostics', async (c) => {
      const refresh = c.req.query('refresh')
      const force = refresh === '1' || refresh === 'true'
      return c.json(await consoleService.getDiagnostics({ force }))
    })
    app.put('/api/admin/settings', async (c) => {
      const admin = c.get('admin')
      if (!canManageStudents(admin)) {
        throw adminError.forbidden('Reviewer role cannot modify game settings.')
      }
      const body = await c.req.json().catch(() => ({}))
      return c.json(await consoleService.updateSettings(body?.settings ?? body, admin))
    })
  }

  if (questionService) {
    app.route('/api/admin/questions', createAdminQuestionsApi({ questionService, mediaService }))
  }

  app.notFound((c) =>
    c.json(
      { error: { code: 'ADMIN_UNAVAILABLE', category: 'AVAILABILITY', message: 'This admin feature is not available right now.' } },
      404
    )
  )

  app.onError((err, c) => {
    const known = err instanceof AdminError ? err : adminError.internal(err?.message)
    if (known.code === 'ADMIN_INTERNAL' || known.code === 'ADMIN_UNAVAILABLE') {
      console?.error?.(err)
    }
    return c.json({ error: known.toPublic() }, statusByCode(known.code))
  })

  return app
}

export default {
  createAdminApi,
  requireAdmin,
  bearerToken,
}