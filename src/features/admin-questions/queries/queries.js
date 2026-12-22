/**
 * Admin Question Builder — TanStack Query hooks (Task 5.10 + v2.0.0).
 *
 * Works seamlessly with both HttpOnly staff cookies and Supabase Auth tokens.
 * Background polling (`refetchInterval`) is disabled to protect Supabase free-tier
 * connection/egress budgets.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAdminAuthOptional } from '../../admin-auth/auth/admin-auth-context.js'
import { questionApiClient, tokenFor } from '../client/client.js'

const KEYS = { list: ['admin', 'questions'], catalogue: ['admin', 'questions', 'catalogue'] }

const questionKey = (filters) => ['admin', 'questions', 'list', JSON.stringify(filters ?? {})]

export function useQuestionList(filters = {}, { enabled = true } = {}) {
  const { status } = useAdminAuthOptional() ?? {}
  const token = tokenFor()
  const isAuthed = status === 'authenticated' || Boolean(token)
  return useQuery({
    queryKey: questionKey(filters),
    queryFn: () => questionApiClient.list(tokenFor() ?? token, filters),
    enabled: enabled && isAuthed,
    retry: 1,
    staleTime: 30 * 1000,
    refetchInterval: false,
  })
}

export function useQuestionDetail(id, { enabled = true } = {}) {
  const { status } = useAdminAuthOptional() ?? {}
  const token = tokenFor()
  const isAuthed = status === 'authenticated' || Boolean(token)
  return useQuery({
    queryKey: ['admin', 'questions', 'detail', String(id)],
    queryFn: () => questionApiClient.getById(tokenFor() ?? token, id),
    enabled: enabled && isAuthed && id != null,
    retry: 1,
    staleTime: 10 * 1000,
  })
}

export function useQuestionCatalogue() {
  const { status } = useAdminAuthOptional() ?? {}
  const token = tokenFor()
  const isAuthed = status === 'authenticated' || Boolean(token)
  return useQuery({
    queryKey: KEYS.catalogue,
    queryFn: () => questionApiClient.catalogue(tokenFor() ?? token),
    enabled: isAuthed,
    staleTime: Infinity,
  })
}

export function useQuestionHealth({ enabled = true } = {}) {
  const { status } = useAdminAuthOptional() ?? {}
  const token = tokenFor()
  const isAuthed = status === 'authenticated' || Boolean(token)
  return useQuery({
    queryKey: ['admin', 'questions', 'health'],
    queryFn: () => questionApiClient.health(tokenFor() ?? token),
    enabled: enabled && isAuthed,
    retry: 1,
    staleTime: 30 * 1000,
    refetchInterval: false,
  })
}

export function useCreateQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft) => questionApiClient.create(tokenFor(), draft),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] }),
  })
}

export function useUpdateQuestion(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft) => questionApiClient.update(tokenFor(), id, draft),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] }),
  })
}

export function useDeleteQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => questionApiClient.remove(tokenFor(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] }),
  })
}

const reviewKey = (filters) => ['admin', 'questions', 'review', JSON.stringify(filters ?? {})]

export function useReviewQueue(filters = {}, { enabled = true } = {}) {
  const { status } = useAdminAuthOptional() ?? {}
  const token = tokenFor()
  const isAuthed = status === 'authenticated' || Boolean(token)
  return useQuery({
    queryKey: reviewKey(filters),
    queryFn: () => questionApiClient.reviewQueue(tokenFor() ?? token, filters),
    enabled: enabled && isAuthed,
    retry: 1,
    staleTime: 15 * 1000,
    refetchInterval: false,
  })
}

export function useQuestionAudit(id, { enabled = true } = {}) {
  const { status } = useAdminAuthOptional() ?? {}
  const token = tokenFor()
  const isAuthed = status === 'authenticated' || Boolean(token)
  return useQuery({
    queryKey: ['admin', 'questions', 'audit', String(id)],
    queryFn: () => questionApiClient.audit(tokenFor() ?? token, id),
    enabled: enabled && isAuthed && id != null,
    retry: 1,
    staleTime: 30 * 1000,
  })
}

function invalidateAll(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] })
}

export function useSubmitForReview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => questionApiClient.submit(tokenFor(), id),
    onSuccess: () => invalidateAll(queryClient),
  })
}

export function useApproveQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }) => questionApiClient.approve(tokenFor(), id, note),
    onSuccess: () => invalidateAll(queryClient),
  })
}

export function useRejectQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }) => questionApiClient.reject(tokenFor(), id, note),
    onSuccess: () => invalidateAll(queryClient),
  })
}

export function usePublishQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => questionApiClient.publish(tokenFor(), id),
    onSuccess: () => invalidateAll(queryClient),
  })
}

export function useArchiveQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => questionApiClient.archive(tokenFor(), id),
    onSuccess: () => invalidateAll(queryClient),
  })
}

export function useCreateQuestionVersion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => questionApiClient.createVersion(tokenFor(), id),
    onSuccess: () => invalidateAll(queryClient),
  })
}

export default {
  useQuestionList,
  useQuestionDetail,
  useQuestionCatalogue,
  useQuestionHealth,
  useCreateQuestion,
  useUpdateQuestion,
  useDeleteQuestion,
  useReviewQueue,
  useQuestionAudit,
  useSubmitForReview,
  useApproveQuestion,
  useRejectQuestion,
  usePublishQuestion,
  useArchiveQuestion,
  useCreateQuestionVersion,
}