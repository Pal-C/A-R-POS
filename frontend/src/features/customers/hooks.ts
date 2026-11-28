import { keepPreviousData, useQuery, type QueryClient } from '@tanstack/react-query'
import { customerKeys, customersApi, type CustomerListParams } from '../../api/customers'

export const CUSTOMERS_PAGE_SIZE = 20

export function useCustomers(params: CustomerListParams) {
  return useQuery({ queryKey: customerKeys.list(params), queryFn: () => customersApi.list(params), placeholderData: keepPreviousData })
}

/** Lists, the sidebar count, pickers and details all read under `customerKeys.all`. */
export function invalidateCustomers(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: customerKeys.all })
}
