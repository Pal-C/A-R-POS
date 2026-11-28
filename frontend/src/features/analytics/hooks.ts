import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { reportKeys, reportsApi, type AnalyticsParams } from '../../api/reports'

/** The period's report; the previous one stays visible while the next loads (FR-017). */
export function useAnalytics(params: AnalyticsParams, enabled: boolean) {
  return useQuery({
    queryKey: reportKeys.analytics(params),
    queryFn: () => reportsApi.analytics(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}
