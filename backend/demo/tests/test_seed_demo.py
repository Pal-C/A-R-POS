"""``manage.py seed_demo`` (specs/011-render-demo-deploy/contracts/seed-demo-command.md)."""

import io
from datetime import timedelta
from unittest import mock

from django.apps import apps
from django.contrib.auth import get_user_model
from django.core.management import CommandError, call_command
from django.db.models import F, Sum
from django.test import TestCase, override_settings

from catalog.models import Product
from customers.models import Customer
from demo.seed import sales as sales_seed
from demo.seed.roles import CASHIER_USERNAME, MANAGER_USERNAME
from inventory.models import InventoryMovement
from sales.models import Sale
from sales.services import store_today
from stringing.models import StringingOrder

User = get_user_model()

PASSWORDS = {
    "DEMO_CASHIER_PASSWORD": "cashier-demo-pass-1",
    "DEMO_MANAGER_PASSWORD": "manager-demo-pass-1",
}
BUSINESS_APPS = ("accounts", "catalog", "inventory", "sales", "customers", "stringing")


def run_seed(*args, answer=None):
    """Runs the command; ``answer`` is what the operator types at a prompt."""
    out = io.StringIO()
    with mock.patch("builtins.input", return_value=answer or ""):
        call_command("seed_demo", *args, stdout=out, stderr=out)
    return out.getvalue()


def row_counts():
    return {
        model._meta.label: model.objects.count()
        for app in BUSINESS_APPS
        for model in apps.get_app_config(app).get_models()
    }


@override_settings(DEMO_MODE=True)
@mock.patch.dict("os.environ", PASSWORDS)
class SeedDemoRefusalTests(TestCase):
    @override_settings(DEMO_MODE=False)
    def test_refuses_when_demo_mode_is_off(self):
        with self.assertRaisesMessage(CommandError, "Demo mode is off"):
            run_seed()
        self.assertFalse(Product.objects.exists())

    def test_refuses_without_passwords_and_does_not_echo_them(self):
        with mock.patch.dict("os.environ", {"DEMO_MANAGER_PASSWORD": ""}):
            with self.assertRaises(CommandError) as ctx:
                run_seed()
        self.assertIn("DEMO_MANAGER_PASSWORD", str(ctx.exception))
        self.assertNotIn(PASSWORDS["DEMO_CASHIER_PASSWORD"], str(ctx.exception))
        self.assertFalse(User.objects.exists())

    def test_failure_midway_leaves_nothing_behind(self):
        with mock.patch.object(
            sales_seed, "seed_sales", side_effect=RuntimeError("boom")
        ):
            with self.assertRaises(RuntimeError):
                run_seed()
        self.assertEqual(sum(row_counts().values()), 0)


@override_settings(DEMO_MODE=True)
@mock.patch.dict("os.environ", PASSWORDS)
class SeedDemoDatasetTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        with (
            mock.patch.dict("os.environ", PASSWORDS),
            override_settings(DEMO_MODE=True),
        ):
            cls.output = run_seed()

    def test_reports_counts(self):
        self.assertIn("Products:", self.output)
        self.assertIn("Sales:", self.output)

    def test_creates_demo_users_without_admin_access(self):
        for username, env in (
            (CASHIER_USERNAME, "DEMO_CASHIER_PASSWORD"),
            (MANAGER_USERNAME, "DEMO_MANAGER_PASSWORD"),
        ):
            user = User.objects.get(username=username)
            self.assertFalse(user.is_staff)
            self.assertFalse(user.is_superuser)
            self.assertTrue(user.check_password(PASSWORDS[env]))

    def test_role_permissions_differ(self):
        cashier = User.objects.get(username=CASHIER_USERNAME)
        manager = User.objects.get(username=MANAGER_USERNAME)
        for perm in (
            "sales.cancel_sale",
            "sales.process_refund",
            "catalog.view_product_cost",
            "catalog.adjust_stock",
        ):
            with self.subTest(perm=perm):
                self.assertFalse(cashier.has_perm(perm))
                self.assertTrue(manager.has_perm(perm))
        self.assertTrue(cashier.has_perm("sales.record_payment"))

    def test_products_cover_every_category_and_stock_states(self):
        products = Product.objects.filter(sku__startswith="DEMO-")
        self.assertGreaterEqual(products.count(), 20)
        self.assertEqual(
            set(products.values_list("category", flat=True)),
            set(Product.Category.values),
        )
        self.assertTrue(products.filter(stock_quantity=0).exists())
        self.assertTrue(
            products.filter(
                stock_quantity__gt=0, stock_quantity__lte=F("low_stock_threshold")
            ).exists()
        )

    def test_stock_matches_movements(self):
        for product in Product.objects.all():
            moved = (
                InventoryMovement.objects.filter(product=product).aggregate(
                    total=Sum("quantity_change")
                )["total"]
                or 0
            )
            with self.subTest(sku=product.sku):
                self.assertEqual(product.stock_quantity, moved)

    def test_customers_are_fictional(self):
        self.assertGreaterEqual(Customer.objects.count(), 10)
        for phone in Customer.objects.values_list("phone_number", flat=True):
            self.assertTrue(phone.startswith("0917-555-01"), phone)

    def test_sales_mix_statuses_and_span_weeks(self):
        sales = Sale.objects.all()
        self.assertGreaterEqual(sales.count(), 50)
        statuses = set(sales.values_list("status", flat=True))
        self.assertTrue(
            {Sale.Status.COMPLETED, Sale.Status.PENDING_PAYMENT, Sale.Status.CANCELLED}
            <= statuses
        )
        today = store_today()
        self.assertTrue(sales.filter(sale_date=today).exists())
        oldest = sales.order_by("sale_date").first().sale_date
        self.assertGreaterEqual(today - oldest, timedelta(weeks=6))

    def test_backdated_sale_history_matches_sale_date(self):
        sale = (
            Sale.objects.filter(sale_date__lt=store_today() - timedelta(days=7))
            .order_by("sale_date")
            .first()
        )
        created = sale.created_at
        self.assertLess(created.date(), store_today() - timedelta(days=6))
        movements = InventoryMovement.objects.filter(sale_item__sale=sale)
        self.assertTrue(movements.exists())
        self.assertTrue(all(m.movement_date == created for m in movements))
        self.assertTrue(all(e.created_at == created for e in sale.events.all()))

    def test_stringing_orders_cover_every_status(self):
        self.assertEqual(
            set(StringingOrder.objects.values_list("status", flat=True)),
            set(StringingOrder.Status.values),
        )
        completed = StringingOrder.objects.filter(
            status=StringingOrder.Status.COMPLETED
        )
        self.assertTrue(all(order.paid_in_full_at for order in completed))

    def test_second_run_is_a_no_op_and_resets_passwords(self):
        before = row_counts()
        with mock.patch.dict("os.environ", {"DEMO_CASHIER_PASSWORD": "rotated-pass-2"}):
            output = run_seed()

        self.assertIn("already present", output)
        self.assertEqual(row_counts(), before)
        cashier = User.objects.get(username=CASHIER_USERNAME)
        self.assertTrue(cashier.check_password("rotated-pass-2"))


@override_settings(DEMO_MODE=True)
@mock.patch.dict("os.environ", PASSWORDS)
class SeedDemoResetTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        with (
            mock.patch.dict("os.environ", PASSWORDS),
            override_settings(DEMO_MODE=True),
        ):
            run_seed()
        cls.fresh_counts = row_counts()

    def add_tester_activity(self):
        from customers.services import create_customer
        from sales.services import checkout_sale

        manager = User.objects.get(username=MANAGER_USERNAME)
        create_customer(full_name="Tester Typed This", phone_number="0917-555-0199")
        product = Product.objects.filter(stock_quantity__gt=5).first()
        checkout_sale(user=manager, items=[{"product": product, "quantity": 1}])

    def test_wrong_answer_leaves_data_unchanged(self):
        self.add_tester_activity()
        before = row_counts()

        output = run_seed("--reset", answer="nope")

        self.assertIn("cancelled", output)
        self.assertEqual(row_counts(), before)

    def test_typed_confirmation_resets(self):
        self.add_tester_activity()

        run_seed("--reset", answer="reset")

        self.assertEqual(row_counts(), self.fresh_counts)

    def test_reset_with_yes_restores_fresh_dataset_and_logins(self):
        self.add_tester_activity()
        self.assertNotEqual(row_counts(), self.fresh_counts)

        output = run_seed("--reset", "--yes")

        self.assertIn("Demo data loaded", output)
        self.assertEqual(row_counts(), self.fresh_counts)
        self.assertFalse(
            Customer.objects.filter(full_name="Tester Typed This").exists()
        )
        manager = User.objects.get(username=MANAGER_USERNAME)
        self.assertTrue(manager.check_password(PASSWORDS["DEMO_MANAGER_PASSWORD"]))

    @override_settings(DEMO_MODE=False)
    def test_reset_refuses_when_demo_mode_is_off(self):
        before = row_counts()
        with self.assertRaisesMessage(CommandError, "Demo mode is off"):
            run_seed("--reset", "--yes")
        self.assertEqual(row_counts(), before)
