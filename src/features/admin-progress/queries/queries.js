/**
 * Admin: Progress overview query (v2.0.0) via `/api/admin/progress`.
 */

import { useQuery } from '@tanstack/react-query'
import { useAdminAuthOptional } from '../../admin-auth/auth/admin-auth-context.js'
import { consoleApiClient } from '../../admin/api/console-client.js'

export function useAdminProgressOverview() {
  const { status } = useAdminAuthOptional() ?? {}
  return useQuery({
    queryKey: ['admin', 'progress'],
    queryFn: () => consoleApiClient.getProgress(),
    enabled: status === 'authenticated',
    staleTime: 30_000,
    refetchInterval: false,
    retry: 1,
  })
}
