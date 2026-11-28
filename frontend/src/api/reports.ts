import { apiGet } from './client'
import type { DateOnly, Money } from './common'

/** specs/009-analytics/contracts/analytics-api.md */
export type Grouping = 'day' | 'month' | 'year'

export interface AnalyticsParams {
  date_from: DateOnly
  date_to: DateOnly
  grouping: Grouping
}

export interface AnalyticsBucket {
  /** First date of the bucket inside the period. */
  start: DateOnly
  amount: Money
}

export interface TopProduct {
  product_id: number
  name: string
  units_sold: number
  revenue: Money
}

export interface AnalyticsReport {
  date_from: DateOnly
  date_to: DateOnly
  grouping: Grouping
  summary: {
    sales_revenue: Money
    completed_transactions: number
    /** Present only for staff with `catalog.view_product_cost` (spec FR-002). */
    gross_profit?: Money
    service_revenue: Money
    service_orders: number
  }
  buckets: AnalyticsBucket[]
  top_products: TopProduct[]
  /** `direct_cost` is present only for staff with `catalog.view_product_cost`. */
  stringing: { orders: number; revenue: Money; direct_cost?: Money }
  revenue_mix: { product_sales: Money; service_revenue: Money }
}

export const reportKeys = {
  all: ['reports'] as const,
  analytics: (params: AnalyticsParams) => [...reportKeys.all, 'analytics', params] as const,
}

export const reportsApi = {
  analytics: (params: AnalyticsParams) => apiGet<AnalyticsReport>('/reports/analytics/', params),
}
