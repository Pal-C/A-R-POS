# Data Model: Reports & Analytics Screen

No new tables or migrations. The report is computed on demand from existing records (spec,
Key Entities).

## Sources

| Record | Fields used | Rule |
|---|---|---|
| `sales.Sale` | `status`, `sale_date`, `total_amount` | COMPLETED and `sale_date` in [from, to] |
| `sales.SaleItem` | `quantity`, `unit_selling_price`, `unit_cost_price`, `discount_amount`, `product` | Lines of those sales |
| `catalog.Product` | `name` | Current name for best sellers |
| `stringing.StringingOrder` | `status`, `paid_in_full_at`, `service_price`, `stencil_price`, `grip_price`, `discount_amount`, `direct_cost` | Not CANCELLED and `paid_in_full_at` in the local range |
| `sales.Payment` | `payment_type`, `status`, `payment_date`, `amount`, `stringing_order` | POSTED REFUND on a COMPLETED order, made on or after `completed_at`, with `payment_date` in the local range |

## Derived: `AnalyticsReport` (selector return value)

| Field | Definition |
|---|---|
| `product_sales` | Σ `Sale.total_amount` |
| `product_cost` | Σ `SaleItem.quantity × unit_cost_price` (internal; feeds `gross_profit`) |
| `service_revenue` | Σ (`service_price + stencil_price + grip_price − discount_amount`) − Σ refunds |
| `service_cost` | Σ `direct_cost` |
| `sales_revenue` | `product_sales + service_revenue` |
| `completed_transactions` | count(completed sales) + `service_orders` |
| `gross_profit` | `(product_sales − product_cost) + (service_revenue − service_cost)` |
| `buckets[]` | `{start: date, amount: Money}`. Amount = product sales + service revenue − refunds in that bucket |
| `top_products[]` | `{product_id, name, units_sold, revenue}`. Revenue = Σ (`quantity × unit_selling_price − discount_amount`), not including sale-level discounts (research R4) |

## Validation: `AnalyticsQuery`

| Field | Rule |
|---|---|
| `date_from`, `date_to` | Dates; `date_from ≤ date_to`; span ≤ 1,827 days |
| `grouping` | `TextChoices` `Grouping`: `day` (span ≤ 92 days), `month` (≤ 60 months touched), `year` |

## Frontend types (`src/api/reports.ts`)

```ts
type Grouping = 'day' | 'month' | 'year'
interface AnalyticsReport {
  date_from: string; date_to: string; grouping: Grouping
  summary: { sales_revenue: Money; completed_transactions: number; gross_profit?: Money; service_revenue: Money; service_orders: number }
  buckets: { start: string; amount: Money }[]
  top_products: { product_id: number; name: string; units_sold: number; revenue: Money }[]
  stringing: { orders: number; revenue: Money; direct_cost?: Money } // ? = cost permission only
  revenue_mix: { product_sales: Money; service_revenue: Money }
}
```

## Frontend period state (`features/analytics/period.ts`)

`{ from: string; to: string; group: Grouping }`, read from and written to the URL (`from`, `to`,
`group`). `validatePeriod()` returns the same messages as the API. `presets(today)` returns
Today, Last 7 days, This month, Last month and This year.
