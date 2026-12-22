/**
 * Admin: Badges & certificates queries (v2.0.0) via `/api/admin/achievements`.
 */

import { useQuery } from '@tanstack/react-query'
import { useAdminAuthOptional } from '../../admin-auth/auth/admin-auth-context.js'
import { consoleApiClient } from '../../admin/api/console-client.js'

export function useAdminAchievementsOverview() {
  const { status } = useAdminAuthOptional() ?? {}
  return useQuery({
    queryKey: ['admin', 'achievements'],
    queryFn: () => consoleApiClient.getAchievements(),
    enabled: status === 'authenticated',
    staleTime: 30_000,
    refetchInterval: false,
    retry: 1,
  })
}

export async function verifyCertificateCode(rawCode) {
  const code = String(rawCode ?? '').trim().toUpperCase()
  if (!code) return null
  const { result } = await consoleApiClient.verifyCertificate(code)
  return result
}
