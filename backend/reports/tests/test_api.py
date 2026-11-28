"""GET /api/reports/analytics/ (contracts/analytics-api.md)."""

from datetime import date
from decimal import Decimal

from django.urls import reverse
from rest_framework.test import APITestCase

from catalog.tests.helpers import grant
from sales.models import Sale
from sales.services import create_draft_sale, finalize_sale
from sales.tests.factories import line, make_product, make_user

URL = reverse("analytics-report")
NOV = {"date_from": "2026-11-01", "date_to": "2026-11-20"}


class AnalyticsAPITests(APITestCase):
    def setUp(self):
        self.user = grant(make_user(), "view_product_cost")
        self.product = make_product(
            name="BG66 Ultimax",
            selling_price=Decimal("450.00"),
            cost_price=Decimal("300.00"),
            stock_quantity=1000,
        )

    def sale(self, sale_date, quantity=1):
        draft = create_draft_sale(user=self.user, items=[line(self.product, quantity)])
        sale = finalize_sale(draft.pk, self.user)
        Sale.objects.filter(pk=sale.pk).update(
            status=Sale.Status.COMPLETED, sale_date=sale_date
        )

    def get(self, **params):
        self.client.force_authenticate(self.user)
        return self.client.get(URL, params)

    def test_requires_authentication(self):
        response = self.client.get(URL, NOV)
        self.assertIn(response.status_code, (401, 403))

    def test_cost_figures_hidden_without_cost_permission(self):
        self.sale(date(2026, 11, 2))
        self.user = make_user()  # no extra permissions (FR-002)

        body = self.get(**NOV).json()

        self.assertNotIn("gross_profit", body["summary"])
        self.assertNotIn("direct_cost", body["stringing"])
        self.assertEqual(body["summary"]["sales_revenue"], "450.00")
        self.assertEqual(body["stringing"], {"orders": 0, "revenue": "0.00"})

    def test_superuser_sees_cost_figures(self):
        self.user = make_user(is_superuser=True)

        body = self.get(**NOV).json()

        self.assertIn("gross_profit", body["summary"])
        self.assertIn("direct_cost", body["stringing"])

    def test_response_shape_with_cost_permission(self):
        self.sale(date(2026, 11, 2), quantity=2)

        response = self.get(**NOV)

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(
            set(body),
            {
                "date_from",
                "date_to",
                "grouping",
                "summary",
                "buckets",
                "top_products",
                "stringing",
                "revenue_mix",
            },
        )
        self.assertEqual(body["grouping"], "day")
        self.assertEqual(
            body["summary"],
            {
                "sales_revenue": "900.00",
                "completed_transactions": 1,
                "gross_profit": "300.00",
                "service_revenue": "0.00",
                "service_orders": 0,
            },
        )
        self.assertEqual(len(body["buckets"]), 20)
        self.assertEqual(
            body["buckets"][1], {"start": "2026-11-02", "amount": "900.00"}
        )
        self.assertEqual(
            body["top_products"],
            [
                {
                    "product_id": self.product.pk,
                    "name": "BG66 Ultimax",
                    "units_sold": 2,
                    "revenue": "900.00",
                }
            ],
        )
        self.assertEqual(
            body["stringing"],
            {"orders": 0, "revenue": "0.00", "direct_cost": "0.00"},
        )
        self.assertEqual(
            body["revenue_mix"],
            {"product_sales": "900.00", "service_revenue": "0.00"},
        )

    def test_monthly_grouping(self):
        body = self.get(
            date_from="2026-01-01", date_to="2026-11-20", grouping="month"
        ).json()
        self.assertEqual(len(body["buckets"]), 11)

    def test_validation_errors(self):
        cases = [
            ({}, "date_from"),
            ({**NOV, "date_from": "nope"}, "date_from"),
            ({**NOV, "grouping": "week"}, "grouping"),
            ({"date_from": "2026-11-02", "date_to": "2026-11-01"}, "date_to"),
            (
                {
                    "date_from": "2021-01-01",
                    "date_to": "2026-01-02",
                    "grouping": "year",
                },
                "date_to",
            ),
            ({"date_from": "2026-01-01", "date_to": "2026-04-03"}, "grouping"),
            ({"date_from": "9999-12-31", "date_to": "9999-12-31"}, "date_from"),
            ({"date_from": "0001-01-01", "date_to": "0001-01-02"}, "date_from"),
            (
                {
                    "date_from": "2021-01-01",
                    "date_to": "2026-01-01",
                    "grouping": "month",
                },
                "grouping",
            ),
        ]
        for params, field in cases:
            with self.subTest(params=params):
                response = self.get(**params)
                self.assertEqual(response.status_code, 400)
                self.assertIn(field, response.json())

    def test_query_count_does_not_grow_with_data(self):
        User = type(self.user)

        def get_as_fresh_user():
            # A fresh instance, as in a real request: permissions not cached.
            self.client.force_authenticate(User.objects.get(pk=self.user.pk))
            # 5 report queries + 2 to load permissions for the cost check.
            with self.assertNumQueries(7):
                self.client.get(URL, NOV)

        self.sale(date(2026, 11, 2))
        get_as_fresh_user()

        for day in range(1, 21):
            self.sale(date(2026, 11, day), quantity=2)
        get_as_fresh_user()
