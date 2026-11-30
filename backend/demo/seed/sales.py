"""Demo sales over the last eight weeks (data-model.md, Demo dataset: Sale)."""

import uuid
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.conf import settings

from inventory.models import InventoryMovement
from sales.models import Payment, Sale, SaleEvent, SaleItem
from sales.services import cancel_sale, checkout_sale, record_payment, store_today

from .catalog import RESERVED_SKUS

SALE_COUNT = 60
DAYS_BACK = 56
NAMESPACE = uuid.UUID("6f1c2a52-8f0e-4d1e-9b0a-0d1e2f3a4b5c")
METHODS = (
    Payment.Method.CASH,
    Payment.Method.CASH,
    Payment.Method.GCASH,
    Payment.Method.MAYA,
    Payment.Method.CARD,
)
BACKDATE_REASON = "Demo data"


def sale_key(index):
    """Fixed checkout id per seeded sale, so a re-run never duplicates one."""
    return uuid.uuid5(NAMESPACE, f"demo-sale-{index}")


def _sale_day(index, today):
    """Spreads sales over ``DAYS_BACK`` days; the last two are today and yesterday."""
    if index >= SALE_COUNT - 2:
        return today - timedelta(days=SALE_COUNT - 1 - index)
    return today - timedelta(days=DAYS_BACK - (index * DAYS_BACK) // (SALE_COUNT - 2))


def _local_moment(day, rng):
    zone = ZoneInfo(settings.STORE_TIME_ZONE)
    return datetime.combine(day, time(rng.randint(10, 19), rng.randint(0, 59)), zone)


def _pick_items(products, stock, rng):
    """One to three in-stock lines; consumables are likelier than rackets."""
    candidates = [
        product
        for sku, product in products.items()
        if sku not in RESERVED_SKUS and stock[sku] > 0
    ]
    weights = [1 if p.category == "RACKET" else 4 for p in candidates]
    chosen = []
    for product in rng.choices(candidates, weights=weights, k=rng.randint(1, 3)):
        if any(picked.sku == product.sku for picked, _ in chosen):
            continue
        quantity = min(
            stock[product.sku], 1 if product.category == "RACKET" else rng.randint(1, 3)
        )
        stock[product.sku] -= quantity
        chosen.append((product, quantity))
    return [{"product": product, "quantity": quantity} for product, quantity in chosen]


def _backdate(sale, moment):
    """Seed-only: aligns timestamps with the backdated sale date.

    Justified in plan.md, Complexity Tracking.
    """
    Sale.objects.filter(pk=sale.pk).update(created_at=moment, finalized_at=moment)
    Sale.objects.filter(pk=sale.pk, cancelled_at__isnull=False).update(
        cancelled_at=moment
    )
    SaleItem.objects.filter(sale=sale).update(created_at=moment)
    Payment.objects.filter(sale=sale).update(payment_date=moment, created_at=moment)
    SaleEvent.objects.filter(sale=sale).update(created_at=moment)
    InventoryMovement.objects.filter(sale_item__sale=sale).update(movement_date=moment)


def seed_sales(*, user, products, customers, rng):
    """Records about 60 sales through ``checkout_sale``.

    Mix: ~85% COMPLETED (paid in full), ~10% PENDING_PAYMENT (half paid),
    3 CANCELLED with a reason. About 60% are linked to a customer.

    Side effects: SALE stock movements, payments and BACKDATED events as the
    services create them; past sales get matching ``created_at``,
    ``finalized_at`` and payment dates. ``user`` needs ``sales.record_payment``,
    ``sales.backdate_sale`` and ``sales.cancel_sale``. Returns the sales.
    """
    today = store_today()
    stock = {sku: product.stock_quantity for sku, product in products.items()}
    sales = []
    for index in range(SALE_COUNT):
        day = _sale_day(index, today)
        items = _pick_items(products, stock, rng)
        sale, _ = checkout_sale(
            user=user,
            items=items,
            customer=rng.choice(customers) if rng.random() < 0.6 else None,
            sale_date=day,
            backdate_reason=BACKDATE_REASON if day < today else "",
            client_transaction_id=sale_key(index),
        )
        pending = index % 10 == 4
        amount = (
            (sale.total_amount / 2).quantize(Decimal("0.01"))
            if pending
            else sale.total_amount
        )
        record_payment(
            user=user, amount=amount, payment_method=rng.choice(METHODS), sale=sale
        )
        if index % 20 == 13:
            cancel_sale(
                sale_id=sale.pk, user=user, reason="Customer changed their mind (demo)"
            )
            for line in items:
                stock[line["product"].sku] += line["quantity"]
        if day < today:
            _backdate(sale, _local_moment(day, rng))
        sales.append(sale)
    return sales
