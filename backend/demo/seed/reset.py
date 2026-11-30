"""Wipes demo business data so the dataset can be reseeded (FR-013).

This is the one sanctioned exception to the append-only rule
(plan.md, Complexity Tracking). Only ``seed_demo --reset`` calls it, and only
when ``DEMO_MODE`` is on.
"""

from django.contrib.auth import get_user_model
from django.db import transaction

from catalog.models import Product, ProductEvent
from customers.models import Customer, CustomerAuditEvent
from inventory.models import InventoryMovement
from preorders.models import PreOrder, PreOrderEvent
from sales.models import Payment, Sale, SaleEvent, SaleItem
from stringing.models import StringingOrder, StringingOrderEvent

from .roles import CASHIER_USERNAME, MANAGER_USERNAME


@transaction.atomic
def reset_demo_data():
    """Deletes all sales, stock, customer, stringing and pre-order records.

    Order follows the PROTECT foreign keys (children first). Groups and any
    non-demo staff accounts are kept; the two demo users are removed so they
    are recreated with fresh passwords. Returns the number of rows deleted.
    """
    deleted = 0
    steps = (
        Payment.objects.all(),
        SaleEvent.objects.all(),
        StringingOrderEvent.objects.all(),
        PreOrderEvent.objects.all(),
        ProductEvent.objects.all(),
        CustomerAuditEvent.objects.all(),
        InventoryMovement.objects.filter(reversal_of__isnull=False),
        InventoryMovement.objects.all(),
        SaleItem.objects.all(),
        Sale.objects.all(),
        StringingOrder.objects.all(),
        PreOrder.objects.all(),
        Customer.objects.all(),
        Product.objects.all(),
        get_user_model().objects.filter(
            username__in=(CASHIER_USERNAME, MANAGER_USERNAME)
        ),
    )
    for queryset in steps:
        count, _ = queryset.delete()
        deleted += count
    return deleted
