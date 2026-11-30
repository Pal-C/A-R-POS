"""``manage.py seed_demo``: loads (or resets) the stakeholder demo dataset.

Contract: specs/011-render-demo-deploy/contracts/seed-demo-command.md.
"""

import os
import random

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from catalog.models import Product
from demo.seed import catalog, customers, roles, sales, stringing
from demo.seed.reset import reset_demo_data

PASSWORD_VARIABLES = ("DEMO_CASHIER_PASSWORD", "DEMO_MANAGER_PASSWORD")
RANDOM_SEED = 20261130


class Command(BaseCommand):
    help = "Load the demo dataset (no-op when present). --reset wipes and reloads it."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete all sales, stock, customer and stringing data, then reseed.",
        )
        parser.add_argument(
            "--yes",
            action="store_true",
            help="Skip the typed confirmation for --reset.",
        )

    def handle(self, *args, reset=False, yes=False, **options):
        if not settings.DEMO_MODE:
            raise CommandError("Demo mode is off; refusing to seed.")
        cashier_password, manager_password = self._passwords()

        if reset:
            if not yes and not self._confirm_reset():
                self.stdout.write("Reset cancelled; nothing changed.")
                return
            with transaction.atomic():
                deleted = reset_demo_data()
                self.stdout.write(f"Deleted {deleted} demo records.")
                self._seed(cashier_password, manager_password)
            return

        if self._already_seeded():
            # Intentional: re-applies passwords, groups and permissions on
            # every boot so the demo accounts always match the environment.
            roles.ensure_users(cashier_password, manager_password)
            self.stdout.write("Demo data already present; nothing to do.")
            return

        with transaction.atomic():
            self._seed(cashier_password, manager_password)

    def _passwords(self):
        values = [os.environ.get(name, "").strip() for name in PASSWORD_VARIABLES]
        missing = [
            name
            for name, value in zip(PASSWORD_VARIABLES, values, strict=True)
            if not value
        ]
        if missing:
            raise CommandError(f"Set {', '.join(missing)} before seeding.")
        return values

    def _confirm_reset(self):
        self.stdout.write(
            "This deletes ALL sales, payments, stock movements, products, customers "
            "and stringing orders in this database."
        )
        return input("Type 'reset' to continue: ").strip() == "reset"

    @staticmethod
    def _already_seeded():
        return (
            get_user_model().objects.filter(username=roles.MANAGER_USERNAME).exists()
            and Product.objects.filter(sku=catalog.MARKER_SKU).exists()
        )

    def _seed(self, cashier_password, manager_password):
        """Creates roles, users and the dataset. Must run inside a transaction."""
        rng = random.Random(RANDOM_SEED)
        _, manager = roles.ensure_users(cashier_password, manager_password)
        products = catalog.seed_products(manager)
        people = customers.seed_customers()
        sold = sales.seed_sales(
            user=manager, products=products, customers=people, rng=rng
        )
        orders = stringing.seed_stringing(user=manager, customers=people, rng=rng)
        self.stdout.write(
            self.style.SUCCESS(
                "Demo data loaded. "
                f"Products: {len(products)}, Customers: {len(people)}, "
                f"Sales: {len(sold)}, Stringing orders: {len(orders)}."
            )
        )
