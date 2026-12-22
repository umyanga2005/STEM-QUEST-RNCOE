/**
 * Admin Settings & Exhibition Staff Management hooks (v2.0.0).
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAdminAuthOptional } from '../../admin-auth/auth/admin-auth-context.js'
import { consoleApiClient } from '../api/console-client.js'

export function useAdminSettings() {
  const { status } = useAdminAuthOptional() ?? {}
  return useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => consoleApiClient.getSettings(),
    enabled: status === 'authenticated',
    staleTime: 30_000,
    refetchInterval: false,
    retry: 1,
  })
}

export function useUpdateAdminSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (settings) => consoleApiClient.updateSettings(settings),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] }),
  })
}

export function useAdminDiagnostics() {
  const { status } = useAdminAuthOptional() ?? {}
  return useQuery({
    queryKey: ['admin', 'diagnostics'],
    queryFn: () => consoleApiClient.getDiagnostics(),
    enabled: status === 'authenticated',
    staleTime: 15_000,
    refetchInterval: false,
    retry: 1,
  })
}

export function useRefreshAdminDiagnostics() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => consoleApiClient.getDiagnostics({ refresh: true }),
    onSuccess: (data) => {
      queryClient.setQueryData(['admin', 'diagnostics'], data)
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] })
    },
  })
}

export function useStaffList() {
  const { status, admin } = useAdminAuthOptional() ?? {}
  return useQuery({
    queryKey: ['admin', 'staff'],
    queryFn: () => consoleApiClient.listStaff(),
    enabled: status === 'authenticated' && (admin?.role === 'superadmin' || admin?.role === 'super_admin'),
    staleTime: 30_000,
    refetchInterval: false,
    retry: 1,
  })
}

export function useCreateStaff() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload) => consoleApiClient.createStaff(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'staff'] }),
  })
}

export function useUpdateStaff() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }) => consoleApiClient.updateStaff(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'staff'] }),
  })
}

export function useDeleteStaff() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => consoleApiClient.deleteStaff(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'staff'] }),
  })
}
