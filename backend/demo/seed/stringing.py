"""Demo stringing orders in every status (data-model.md, Demo dataset)."""

import uuid
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.conf import settings
from django.utils import timezone

from sales.models import Payment
from sales.services import store_today
from stringing.models import StringingOrder
from stringing.services import (
    cancel_stringing_order,
    change_status,
    record_order_payment,
    take_in_order,
)

S = StringingOrder.Status
NAMESPACE = uuid.UUID("2b7d9c4e-1a3f-4e5d-8c6b-7a8f9e0d1c2b")
SERVICE_PRICE = Decimal("350.00")
STENCIL_PRICE = Decimal("50.00")
GRIP_PRICE = Decimal("120.00")
STORE_STRING_DISCOUNT = Decimal("100.00")
STRING_COST = Decimal("180.00")

# (target status, days ago received)
PLAN = (
    (S.RECEIVED, 0),
    (S.RECEIVED, 0),
    (S.RECEIVED, 1),
    (S.IN_PROGRESS, 1),
    (S.IN_PROGRESS, 2),
    (S.IN_PROGRESS, 2),
    (S.READY, 3),
    (S.READY, 4),
    (S.READY, 5),
    (S.COMPLETED, 9),
    (S.COMPLETED, 16),
    (S.COMPLETED, 24),
    (S.COMPLETED, 33),
    (S.COMPLETED, 45),
    (S.CANCELLED, 6),
)
PATH = {
    S.RECEIVED: (),
    S.IN_PROGRESS: (S.IN_PROGRESS,),
    S.READY: (S.IN_PROGRESS, S.READY),
    S.COMPLETED: (S.IN_PROGRESS, S.READY, S.COMPLETED),
    S.CANCELLED: (),
}
RACKETS = (
    "Yonex Astrox 77",
    "Victor Jetspeed S12",
    "Li-Ning Halbertec 8000",
    "Yonex Nanoflare 800",
)
STRINGS = ("Yonex BG80", "Yonex Exbolt 63", "Victor VBS-66N", "Yonex BG65")


def _moment(day, hour):
    return datetime.combine(day, time(hour, 0), ZoneInfo(settings.STORE_TIME_ZONE))


def _take_in(index, *, user, customers, rng):
    from_store = index % 3 == 0
    has_stencil = index % 4 == 1
    has_grip = index % 5 == 2
    fields = {
        "customer": customers[index % len(customers)] if index % 4 else None,
        "racket_description": RACKETS[index % len(RACKETS)],
        "string_type": STRINGS[index % len(STRINGS)],
        "tension": f"{rng.randint(22, 28)} lbs",
        "service_price": SERVICE_PRICE,
        "string_from_store": from_store,
        "discount_amount": STORE_STRING_DISCOUNT if from_store else Decimal("0"),
        "direct_cost": STRING_COST if from_store else Decimal("0"),
        "has_stencil": has_stencil,
        "stencil_price": STENCIL_PRICE if has_stencil else Decimal("0"),
        "has_grip": has_grip,
        "grip_price": GRIP_PRICE if has_grip else Decimal("0"),
    }
    deposit = (
        {"amount": Decimal("100.00"), "payment_method": Payment.Method.CASH}
        if index % 2
        else None
    )
    order, _ = take_in_order(
        user=user,
        deposit=deposit,
        client_transaction_id=uuid.uuid5(NAMESPACE, f"demo-stringing-{index}"),
        **fields,
    )
    return order


def _backdate(order, received_day):
    """Seed-only: moves the order's timeline back to ``received_day``.

    Justified in plan.md, Complexity Tracking.
    """
    order.refresh_from_db()
    received = min(_moment(received_day, 10), timezone.now())
    changes = {"created_at": received}
    if order.ready_at:
        changes["ready_at"] = min(received + timedelta(days=1), timezone.now())
    if order.completed_at:
        changes["completed_at"] = min(received + timedelta(days=2), timezone.now())
    if order.paid_in_full_at:
        changes["paid_in_full_at"] = changes.get("completed_at", received)
    if order.cancelled_at:
        changes["cancelled_at"] = min(received + timedelta(days=1), timezone.now())
    StringingOrder.objects.filter(pk=order.pk).update(**changes)
    Payment.objects.filter(stringing_order=order).update(
        payment_date=changes.get("completed_at", received)
    )


def seed_stringing(*, user, customers, rng):
    """Creates 15 orders through the stringing services, one path per ``PLAN`` row.

    Side effects: orders, status events and payments as the services create
    them; completed orders are paid in full first; one order is cancelled.
    Timestamps are then backdated. ``user`` needs ``sales.record_payment``
    and ``stringing.cancel_stringingorder``. Returns the orders.
    """
    today = store_today()
    orders = []
    for index, (target, days_ago) in enumerate(PLAN):
        order = _take_in(index, user=user, customers=customers, rng=rng)
        for status in PATH[target]:
            if status == S.COMPLETED:
                order.refresh_from_db()
                balance = order.total_amount - sum(
                    p.amount for p in Payment.objects.filter(stringing_order=order)
                )
                if balance > 0:
                    record_order_payment(
                        order_id=order.pk,
                        user=user,
                        amount=balance,
                        payment_method=Payment.Method.GCASH,
                    )
            change_status(order_id=order.pk, user=user, to_status=status)
        if target == S.CANCELLED:
            cancel_stringing_order(
                order_id=order.pk,
                user=user,
                reason="Customer picked up the racket unstrung (demo)",
                materials_used=False,
            )
        _backdate(order, today - timedelta(days=days_ago))
        orders.append(order)
    return orders
