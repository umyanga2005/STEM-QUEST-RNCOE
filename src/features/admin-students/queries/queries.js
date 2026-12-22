/**
 * Admin: Student list, detail & per-student special-needs quiz management hooks (v2.0.0).
 *
 * Uses `/api/admin/students/*` instead of direct browser Supabase calls so both
 * Hybrid Demo and Supabase Production deployments share the same paginated,
 * role-guarded backend with zero background polling.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAdminAuthOptional } from '../../admin-auth/auth/admin-auth-context.js'
import { consoleApiClient } from '../../admin/api/console-client.js'

export function useAdminStudentList({ q = '', limit = 25, offset = 0 } = {}) {
  const { status } = useAdminAuthOptional() ?? {}
  return useQuery({
    queryKey: ['admin', 'students', 'list', { q, limit, offset }],
    queryFn: () => consoleApiClient.listStudents({ q, limit, offset }),
    enabled: status === 'authenticated',
    staleTime: 30_000,
    refetchInterval: false,
    retry: 1,
  })
}

export function useAdminStudentDetail(studentId) {
  const { status } = useAdminAuthOptional() ?? {}
  return useQuery({
    queryKey: ['admin', 'students', 'detail', String(studentId)],
    queryFn: () => consoleApiClient.getStudentDetail(studentId),
    enabled: status === 'authenticated' && studentId != null,
    staleTime: 10_000,
    refetchInterval: false,
    retry: 1,
  })
}

function invalidateStudent(queryClient, studentId) {
  queryClient.invalidateQueries({ queryKey: ['admin', 'students'] })
  if (studentId != null) {
    queryClient.invalidateQueries({ queryKey: ['admin', 'students', 'detail', String(studentId)] })
  }
}

export function useUpdateStudentQuizProfile(studentId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (quizProfile) => consoleApiClient.updateQuizProfile(studentId, quizProfile),
    onSuccess: () => invalidateStudent(queryClient, studentId),
  })
}

export function useGrantSpecialAccess(studentId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload) => consoleApiClient.grantSpecialAccess(studentId, payload),
    onSuccess: () => invalidateStudent(queryClient, studentId),
  })
}

export function useRevokeSpecialAccess(studentId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (grantId) => consoleApiClient.revokeSpecialAccess(studentId, grantId),
    onSuccess: () => invalidateStudent(queryClient, studentId),
  })
}

export function useAbandonStudentSession(studentId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (sessionId) => consoleApiClient.abandonSession(studentId, sessionId),
    onSuccess: () => invalidateStudent(queryClient, studentId),
  })
}

export function useResetStudentQuizData(studentId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (opts) => consoleApiClient.resetStudentQuizData(studentId, opts),
    onSuccess: () => {
      invalidateStudent(queryClient, studentId)
      queryClient.invalidateQueries({ queryKey: ['admin', 'progress'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'leaderboards'] })
    },
  })
}
