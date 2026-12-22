/**
 * Admin: Leaderboard overview query (v2.0.0) via `/api/admin/leaderboards`.
 */

import { useQuery } from '@tanstack/react-query'
import { useAdminAuthOptional } from '../../admin-auth/auth/admin-auth-context.js'
import { consoleApiClient } from '../../admin/api/console-client.js'

export function useAdminLeaderboardOverview() {
  const { status } = useAdminAuthOptional() ?? {}
  return useQuery({
    queryKey: ['admin', 'leaderboards'],
    queryFn: () => consoleApiClient.getLeaderboards(),
    enabled: status === 'authenticated',
    staleTime: 15_000,
    refetchInterval: false,
    retry: 1,
  })
}
