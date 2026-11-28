"""analytics_report(): figures, buckets and best sellers (spec 009)."""

from datetime import date, datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.core.exceptions import ValidationError
from django.test import TestCase

from reports.selectors import Grouping, analytics_report, bucket_starts
from sales.models import Payment, Sale
from sales.services import cancel_sale, create_draft_sale, finalize_sale
from sales.tests.factories import line, make_product
from stringing.models import StringingOrder
from stringing.selectors import revenue_report
from stringing.services import cancel_stringing_order, change_status
from stringing.tests.factories import make_order, make_payment, make_user

D = Decimal
MANILA = ZoneInfo("Asia/Manila")
NOV_1, NOV_30 = date(2026, 11, 1), date(2026, 11, 30)


class ReportData:
    """Helpers to place sales and stringing orders on chosen dates."""

    def setUp(self):
        self.user = make_user()

    def sale(self, sale_date, *lines, status=Sale.Status.COMPLETED, discount="0.00"):
        draft = create_draft_sale(
            user=self.user, items=list(lines), discount_amount=D(discount)
        )
        sale = finalize_sale(draft.pk, self.user)
        Sale.objects.filter(pk=sale.pk).update(status=status, sale_date=sale_date)
        sale.refresh_from_db()
        return sale

    def product(self, price, cost, name=None):
        values = {"selling_price": D(price), "cost_price": D(cost)}
        if name:
            values["name"] = name
        return make_product(stock_quantity=1000, **values)

    def at(self, day, hour=12, minute=0, month=11):
        return datetime(2026, month, day, hour, minute, tzinfo=MANILA)

    def paid_order(self, paid_at, **overrides):
        order = make_order(self.user, **overrides)
        make_payment(order, f"{order.total_amount:.2f}")
        StringingOrder.objects.filter(pk=order.pk).update(
            paid_in_full_at=paid_at, created_at=paid_at
        )
        order.refresh_from_db()
        return order

    def refund_after_pickup(self, order, amount, refunded_at):
        for status in (
            StringingOrder.Status.IN_PROGRESS,
            StringingOrder.Status.READY,
            StringingOrder.Status.COMPLETED,
        ):
            change_status(order_id=order.pk, user=self.user, to_status=status)
        StringingOrder.objects.filter(pk=order.pk).update(
            completed_at=order.paid_in_full_at
        )
        refund = make_payment(order, amount, payment_type=Payment.PaymentType.REFUND)
        Payment.objects.filter(pk=refund.pk).update(payment_date=refunded_at)


class SummaryTests(ReportData, TestCase):
    def test_only_completed_sales_count(self):
        racket = self.product("1000.00", "600.00")
        grip = self.product("500.00", "200.00")
        self.sale(date(2026, 11, 3), line(racket, 1))
        self.sale(date(2026, 11, 4), line(grip, 1))
        self.sale(
            date(2026, 11, 5), line(racket, 1), status=Sale.Status.PENDING_PAYMENT
        )
        cancelled = self.sale(
            date(2026, 11, 5), line(grip, 1), status=Sale.Status.PENDING_PAYMENT
        )
        cancel_sale(sale_id=cancelled.pk, user=self.user, reason="test")
        create_draft_sale(user=self.user, items=[line(racket, 1)])

        summary = analytics_report(NOV_1, NOV_30)["summary"]

        self.assertEqual(summary["sales_revenue"], D("1500.00"))
        self.assertEqual(summary["completed_transactions"], 2)
        self.assertEqual(summary["gross_profit"], D("700.00"))
        self.assertEqual(summary["service_revenue"], D("0.00"))

    def test_sales_and_stringing_combined(self):
        # Spec US1-2: (1,500 − 800) + (900 − 250) = 1,350.
        racket = self.product("1000.00", "600.00")
        grip = self.product("500.00", "200.00")
        self.sale(date(2026, 11, 3), line(racket, 1))
        self.sale(date(2026, 11, 4), line(grip, 1))
        self.paid_order(
            self.at(5),
            service_price=D("500.00"),
            discount_amount=D("0.00"),
            direct_cost=D("150.00"),
        )
        self.paid_order(
            self.at(6),
            service_price=D("400.00"),
            discount_amount=D("0.00"),
            direct_cost=D("100.00"),
        )

        report = analytics_report(NOV_1, NOV_30)

        self.assertEqual(
            report["summary"],
            {
                "sales_revenue": D("2400.00"),
                "completed_transactions": 4,
                "gross_profit": D("1350.00"),
                "service_revenue": D("900.00"),
                "service_orders": 2,
            },
        )
        self.assertEqual(
            report["stringing"],
            {"orders": 2, "revenue": D("900.00"), "direct_cost": D("250.00")},
        )
        self.assertEqual(
            report["revenue_mix"],
            {"product_sales": D("1500.00"), "service_revenue": D("900.00")},
        )

    def test_profit_uses_cost_snapshot_and_discounted_total(self):
        product = self.product("1000.00", "600.00")
        self.sale(
            date(2026, 11, 3), line(product, 2, discount="100.00"), discount="50.00"
        )
        # The catalog cost changes after the sale; the snapshot still applies.
        product.cost_price = D("900.00")
        product.save()

        summary = analytics_report(NOV_1, NOV_30)["summary"]

        self.assertEqual(summary["sales_revenue"], D("1850.00"))
        self.assertEqual(summary["gross_profit"], D("650.00"))

    def test_backdated_sale_and_inclusive_boundaries(self):
        product = self.product("100.00", "50.00")
        self.sale(NOV_1, line(product, 1))
        self.sale(NOV_30, line(product, 1))
        self.sale(date(2026, 10, 31), line(product, 1))
        self.sale(date(2026, 12, 1), line(product, 1))

        summary = analytics_report(NOV_1, NOV_30)["summary"]

        self.assertEqual(summary["completed_transactions"], 2)

    def test_stringing_counted_in_store_time_zone(self):
        self.paid_order(self.at(30, 23, 30))  # 15:30 UTC on Nov 30
        self.paid_order(datetime(2026, 12, 1, 0, 30, tzinfo=MANILA))  # Nov 30 in UTC

        self.assertEqual(
            analytics_report(NOV_1, NOV_30)["summary"]["service_orders"], 1
        )

    def test_unpaid_and_cancelled_orders_excluded(self):
        partial = make_order(self.user)
        make_payment(partial, "100.00")
        cancelled = self.paid_order(self.at(5))
        cancel_stringing_order(
            order_id=cancelled.pk, user=self.user, reason="x", materials_used=False
        )

        stringing = analytics_report(NOV_1, NOV_30)["stringing"]

        self.assertEqual(stringing["orders"], 0)
        self.assertEqual(stringing["revenue"], D("0.00"))

    def test_service_revenue_matches_stringing_report(self):
        # SC-004: the same rule as the stringing revenue report, refunds included.
        order = self.paid_order(self.at(10))
        self.paid_order(self.at(12), has_grip=True, grip_price=D("120.00"))
        self.refund_after_pickup(order, "40.00", self.at(15))

        report = analytics_report(NOV_1, NOV_30)
        expected = revenue_report(NOV_1, NOV_30)

        self.assertEqual(
            report["summary"]["service_revenue"], expected["net_revenue_after_refunds"]
        )
        self.assertEqual(
            report["stringing"]["direct_cost"], expected["total_direct_cost"]
        )
        self.assertEqual(report["stringing"]["orders"], expected["orders_count"])
        self.assertEqual(report["summary"]["service_revenue"], D("880.00"))

    def test_empty_period(self):
        report = analytics_report(NOV_1, NOV_30)

        self.assertEqual(report["summary"]["sales_revenue"], D("0"))
        self.assertEqual(report["summary"]["completed_transactions"], 0)
        self.assertEqual(report["top_products"], [])
        self.assertEqual(len(report["buckets"]), 30)
        self.assertTrue(all(b["amount"] == 0 for b in report["buckets"]))


class BucketTests(ReportData, TestCase):
    def test_bucket_starts_without_gaps(self):
        self.assertEqual(
            bucket_starts(date(2026, 11, 29), date(2026, 12, 2), Grouping.DAY),
            [
                date(2026, 11, 29),
                date(2026, 11, 30),
                date(2026, 12, 1),
                date(2026, 12, 2),
            ],
        )
        self.assertEqual(
            bucket_starts(date(2025, 11, 15), date(2026, 2, 3), Grouping.MONTH),
            [date(2025, 11, 15), date(2025, 12, 1), date(2026, 1, 1), date(2026, 2, 1)],
        )
        self.assertEqual(
            bucket_starts(date(2024, 6, 1), date(2026, 1, 1), Grouping.YEAR),
            [date(2024, 6, 1), date(2025, 1, 1), date(2026, 1, 1)],
        )

    def test_daily_buckets_sum_to_sales_revenue(self):
        product = self.product("100.00", "50.00")
        self.sale(date(2026, 11, 2), line(product, 1))
        self.sale(date(2026, 11, 2), line(product, 2))
        self.sale(date(2026, 11, 4), line(product, 1))
        order = self.paid_order(self.at(4, 22))
        self.refund_after_pickup(order, "25.00", self.at(5, 9))

        report = analytics_report(date(2026, 11, 1), date(2026, 11, 5))

        self.assertEqual(
            [(b["start"].day, b["amount"]) for b in report["buckets"]],
            [
                (1, D("0")),
                (2, D("300.00")),
                (3, D("0")),
                (4, D("500.00")),
                (5, D("-25.00")),
            ],
        )
        self.assertEqual(
            sum(b["amount"] for b in report["buckets"]),
            report["summary"]["sales_revenue"],
        )

    def test_monthly_buckets_with_partial_first_month(self):
        product = self.product("100.00", "50.00")
        self.sale(date(2026, 10, 20), line(product, 1))
        self.sale(date(2026, 10, 1), line(product, 5))  # before the period
        self.paid_order(self.at(1, 0, 10, month=12))  # Dec 1 local, Nov 30 UTC

        report = analytics_report(
            date(2026, 10, 15), date(2026, 12, 31), Grouping.MONTH
        )

        self.assertEqual(
            [(b["start"], b["amount"]) for b in report["buckets"]],
            [
                (date(2026, 10, 15), D("100.00")),
                (date(2026, 11, 1), D("0")),
                (date(2026, 12, 1), D("400.00")),
            ],
        )

    def test_yearly_buckets(self):
        product = self.product("100.00", "50.00")
        self.sale(date(2025, 3, 1), line(product, 1))
        self.sale(date(2026, 3, 1), line(product, 2))

        report = analytics_report(date(2025, 1, 1), date(2026, 12, 31), Grouping.YEAR)

        self.assertEqual(
            [(b["start"].year, b["amount"]) for b in report["buckets"]],
            [(2025, D("100.00")), (2026, D("200.00"))],
        )


class TopProductsTests(ReportData, TestCase):
    def test_top_five_by_units_then_revenue_then_name(self):
        a = self.product("10.00", "5.00", name="Alpha")
        b = self.product("20.00", "5.00", name="Bravo")
        c = self.product("10.00", "5.00", name="Charlie")
        d = self.product("10.00", "5.00", name="Delta")
        e = self.product("10.00", "5.00", name="Echo")
        f = self.product("10.00", "5.00", name="Foxtrot")
        self.sale(date(2026, 11, 3), line(a, 4), line(b, 4), line(c, 9))
        self.sale(
            date(2026, 11, 4), line(d, 4), line(e, 2, discount="5.00"), line(f, 1)
        )
        cancelled = self.sale(
            date(2026, 11, 5), line(f, 50), status=Sale.Status.PENDING_PAYMENT
        )
        cancel_sale(sale_id=cancelled.pk, user=self.user, reason="test")

        top = analytics_report(NOV_1, NOV_30)["top_products"]

        self.assertEqual(
            [(p["name"], p["units_sold"], p["revenue"]) for p in top],
            [
                ("Charlie", 9, D("90.00")),
                ("Bravo", 4, D("80.00")),
                ("Alpha", 4, D("40.00")),
                ("Delta", 4, D("40.00")),
                ("Echo", 2, D("15.00")),
            ],
        )
        self.assertEqual(top[0]["product_id"], c.pk)


class ValidationTests(TestCase):
    def assertRejects(self, field, date_from, date_to, grouping=Grouping.DAY):
        with self.assertRaises(ValidationError) as ctx:
            analytics_report(date_from, date_to, grouping)
        self.assertIn(field, ctx.exception.message_dict)

    def test_limits(self):
        self.assertRejects("date_to", date(2026, 11, 2), date(2026, 11, 1))
        self.assertRejects("date_to", date(2021, 1, 1), date(2026, 1, 2), Grouping.YEAR)
        self.assertRejects("grouping", date(2026, 1, 1), date(2026, 4, 3))  # 93 days
        self.assertRejects(
            "grouping", date(2021, 1, 1), date(2026, 1, 1), Grouping.MONTH
        )

    def test_dates_outside_the_supported_window(self):
        # Edge dates would overflow date arithmetic (500) without this check.
        self.assertRejects("date_from", date(1999, 12, 31), date(2000, 1, 5))
        self.assertRejects("date_to", date(2099, 12, 1), date(2100, 1, 1))
        self.assertRejects("date_from", date(1, 1, 1), date(1, 1, 2))
        self.assertRejects(
            "date_from", date(9999, 12, 31), date(9999, 12, 31), Grouping.YEAR
        )
        analytics_report(date(2099, 12, 1), date(2099, 12, 31))

    def test_largest_allowed_periods(self):
        analytics_report(date(2026, 1, 1), date(2026, 4, 2))  # 92 days
        analytics_report(
            date(2022, 1, 1), date(2026, 12, 31), Grouping.MONTH
        )  # 60 months
        analytics_report(date(2022, 1, 1), date(2026, 12, 31), Grouping.YEAR)
