"""
Read-only analytics for the Reports & Analytics screen (spec 009).

Revenue rules come from the owning apps (research R2):

- products: ``sales.selectors.completed_sales`` (COMPLETED, by ``sale_date``);
- services: ``stringing.selectors.recognized_filter`` (paid in full, by
  ``paid_in_full_at``) minus ``after_pickup_refunds`` (by refund date).

Every figure is aggregated in the database in five queries, whatever the
period length (research R3).
"""

from datetime import date, datetime, timedelta

from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Count, F, Sum
from django.db.models.functions import (
    Coalesce,
    TruncDate,
    TruncMonth,
    TruncYear,
)

from sales.models import SaleItem
from sales.selectors import MONEY, ZERO, completed_sales
from stringing.models import StringingOrder
from stringing.selectors import (
    ORDER_TOTAL,
    after_pickup_refunds,
    local_day_range,
    recognized_filter,
    store_tz,
)

MAX_RANGE_DAYS = 1827  # 5 years, including one leap day
# Dates outside this window are typos; they also overflow date arithmetic.
EARLIEST_DATE = date(2000, 1, 1)
LATEST_DATE = date(2099, 12, 31)
OUT_OF_RANGE_MESSAGE = "Choose dates between 2000 and 2099."

MAX_DAY_BUCKETS = 92
MAX_MONTH_BUCKETS = 60
TOP_PRODUCTS = 5


class Grouping(models.TextChoices):
    DAY = "day", "Daily"
    MONTH = "month", "Monthly"
    YEAR = "year", "Yearly"


def _months_touched(date_from, date_to):
    return (date_to.year - date_from.year) * 12 + date_to.month - date_from.month + 1


def validate_period(date_from, date_to, grouping):
    """Raises a field-keyed ValidationError for an unusable period (FR-007)."""
    for field, value in (("date_from", date_from), ("date_to", date_to)):
        if not EARLIEST_DATE <= value <= LATEST_DATE:
            raise ValidationError({field: [OUT_OF_RANGE_MESSAGE]})
    if date_from > date_to:
        raise ValidationError(
            {"date_to": ["End date must be on or after the start date."]}
        )
    if (date_to - date_from).days + 1 > MAX_RANGE_DAYS:
        raise ValidationError({"date_to": ["Choose a period of 5 years or less."]})
    if grouping == Grouping.DAY and (date_to - date_from).days + 1 > MAX_DAY_BUCKETS:
        raise ValidationError(
            {
                "grouping": [
                    "Daily view covers up to 92 days. Choose Monthly or Yearly, "
                    "or a shorter period."
                ]
            }
        )
    if (
        grouping == Grouping.MONTH
        and _months_touched(date_from, date_to) > MAX_MONTH_BUCKETS
    ):
        raise ValidationError(
            {
                "grouping": [
                    "Monthly view covers up to 60 months. Choose Yearly or a "
                    "shorter period."
                ]
            }
        )


def _truncate(value, grouping):
    if grouping == Grouping.MONTH:
        return value.replace(day=1)
    if grouping == Grouping.YEAR:
        return value.replace(month=1, day=1)
    return value


def bucket_starts(date_from, date_to, grouping):
    """
    Start dates of every bucket in the period, in order and without gaps.
    The first bucket starts at ``date_from`` even mid-month or mid-year.
    """
    starts = []
    current = _truncate(date_from, grouping)
    while current <= date_to:
        starts.append(max(current, date_from))
        if grouping == Grouping.DAY:
            current += timedelta(days=1)
        elif grouping == Grouping.MONTH:
            year, month = divmod(current.month, 12)
            current = date(current.year + year, month + 1, 1)
        else:
            current = date(current.year + 1, 1, 1)
    return starts


_DATE_TRUNC = {
    Grouping.DAY: lambda field, tz: TruncDate(field, tzinfo=tz),
    Grouping.MONTH: lambda field, tz: TruncMonth(field, tzinfo=tz),
    Grouping.YEAR: lambda field, tz: TruncYear(field, tzinfo=tz),
}


def _bucket_expression(field, grouping, *, is_datetime):
    """Database expression for a row's bucket (store-local for datetimes)."""
    tz = store_tz() if is_datetime else None
    if grouping == Grouping.DAY and not is_datetime:
        return F(field)
    return _DATE_TRUNC[grouping](field, tz)


def _as_local_date(value):
    if isinstance(value, datetime):
        return value.astimezone(store_tz()).date()
    return value


def _money_sum(expression):
    return Coalesce(Sum(expression, output_field=MONEY), ZERO, output_field=MONEY)


def _grouped(queryset, field, grouping, *, is_datetime, **aggregates):
    """One query: ``{bucket date: {aggregate: value}}``."""
    rows = (
        queryset.order_by()
        .annotate(bucket=_bucket_expression(field, grouping, is_datetime=is_datetime))
        .values("bucket")
        .annotate(**aggregates)
    )
    return {_as_local_date(row.pop("bucket")): row for row in rows}


def _top_products(items):
    rows = (
        items.order_by()
        .values("product_id", name=F("product__name"))
        .annotate(
            units_sold=Sum("quantity"),
            revenue=_money_sum(
                F("quantity") * F("unit_selling_price") - F("discount_amount")
            ),
        )
        .order_by("-units_sold", "-revenue", "name")[:TOP_PRODUCTS]
    )
    return list(rows)


def analytics_report(date_from, date_to, grouping=Grouping.DAY):
    """
    Sales, profit and stringing figures for store-local dates
    ``date_from``..``date_to`` inclusive, with chart buckets by ``grouping``
    (spec FR-008 to FR-015). Read-only; runs five queries.
    """
    validate_period(date_from, date_to, grouping)
    start, end = local_day_range(date_from, date_to)

    sales = completed_sales(date_from, date_to)
    sales_by_bucket = _grouped(
        sales,
        "sale_date",
        grouping,
        is_datetime=False,
        amount=_money_sum("total_amount"),
        count=Count("pk"),
    )
    items = SaleItem.objects.filter(sale__in=sales)
    product_cost = items.aggregate(
        cost=_money_sum(F("quantity") * F("unit_cost_price"))
    )["cost"]

    orders_by_bucket = _grouped(
        StringingOrder.objects.filter(recognized_filter(start, end)),
        "paid_in_full_at",
        grouping,
        is_datetime=True,
        orders=Count("pk"),
        revenue=_money_sum(ORDER_TOTAL),
        direct_cost=_money_sum("direct_cost"),
    )
    refunds_by_bucket = _grouped(
        after_pickup_refunds(start, end),
        "payment_date",
        grouping,
        is_datetime=True,
        amount=_money_sum("amount"),
    )

    def total(source, key):
        return sum((row[key] for row in source.values()), ZERO.value)

    product_sales = total(sales_by_bucket, "amount")
    service_revenue = total(orders_by_bucket, "revenue") - total(
        refunds_by_bucket, "amount"
    )
    service_orders = sum(row["orders"] for row in orders_by_bucket.values())
    service_cost = total(orders_by_bucket, "direct_cost")

    def bucket_amount(bucket_start):
        key = _truncate(bucket_start, grouping)
        return (
            sales_by_bucket.get(key, {}).get("amount", ZERO.value)
            + orders_by_bucket.get(key, {}).get("revenue", ZERO.value)
            - refunds_by_bucket.get(key, {}).get("amount", ZERO.value)
        )

    return {
        "date_from": date_from,
        "date_to": date_to,
        "grouping": grouping,
        "summary": {
            "sales_revenue": product_sales + service_revenue,
            "completed_transactions": sum(
                row["count"] for row in sales_by_bucket.values()
            )
            + service_orders,
            "gross_profit": (product_sales - product_cost)
            + (service_revenue - service_cost),
            "service_revenue": service_revenue,
            "service_orders": service_orders,
        },
        "buckets": [
            {"start": s, "amount": bucket_amount(s)}
            for s in bucket_starts(date_from, date_to, grouping)
        ],
        "top_products": _top_products(items),
        "stringing": {
            "orders": service_orders,
            "revenue": service_revenue,
            "direct_cost": service_cost,
        },
        "revenue_mix": {
            "product_sales": product_sales,
            "service_revenue": service_revenue,
        },
    }
