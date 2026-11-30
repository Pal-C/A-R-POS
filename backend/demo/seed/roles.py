"""Demo roles and staff accounts (spec 011 data-model.md, Demo roles)."""

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.management import CommandError

CASHIER_GROUP = "Demo Cashier"
MANAGER_GROUP = "Demo Manager"
CASHIER_USERNAME = "demo.cashier"
MANAGER_USERNAME = "demo.manager"

# Everyday counter work. Most API views only need a signed-in user; these
# are the explicit permissions the app checks, plus matching model rights.
CASHIER_PERMISSIONS = (
    "sales.finalize_sale",
    "sales.record_payment",
    "sales.view_sale",
    "sales.add_sale",
    "catalog.view_product",
    "customers.view_customer",
    "customers.add_customer",
    "customers.change_customer",
    "stringing.view_stringingorder",
    "stringing.add_stringingorder",
    "stringing.change_stringingorder",
)

# Sensitive actions a store manager may take on top of the cashier's.
MANAGER_EXTRA_PERMISSIONS = (
    "sales.cancel_sale",
    "sales.process_refund",
    "sales.apply_sale_discount",
    "sales.backdate_sale",
    "sales.view_sales_reports",
    "catalog.adjust_stock",
    "catalog.view_product_cost",
    "catalog.add_product",
    "catalog.change_product",
    "inventory.view_inventorymovement",
    "inventory.add_inventorymovement",
    "customers.archive_customer",
    "customers.delete_customer",
    "stringing.cancel_stringingorder",
    "stringing.view_stringing_financials",
)


def _permissions(labels):
    found = []
    for label in labels:
        app_label, codename = label.split(".", 1)
        try:
            found.append(
                Permission.objects.get(
                    content_type__app_label=app_label, codename=codename
                )
            )
        except Permission.DoesNotExist:
            raise CommandError(f"Permission {label} does not exist.") from None
    return found


def ensure_roles():
    """Creates or refreshes the two demo groups. Returns ``(cashier, manager)``.

    Side effects: replaces each group's permission set with the lists above.
    """
    cashier, _ = Group.objects.get_or_create(name=CASHIER_GROUP)
    cashier.permissions.set(_permissions(CASHIER_PERMISSIONS))
    manager, _ = Group.objects.get_or_create(name=MANAGER_GROUP)
    manager.permissions.set(
        _permissions(CASHIER_PERMISSIONS + MANAGER_EXTRA_PERMISSIONS)
    )
    return cashier, manager


def ensure_users(cashier_password, manager_password):
    """Creates or updates ``demo.cashier`` and ``demo.manager``.

    Side effects: sets both passwords on every call (so changing the
    environment rotates them), keeps both users active, non-staff and
    non-superuser, and puts each in exactly its demo group. Returns fresh
    ``(cashier, manager)`` instances (no cached permissions).
    """
    cashier_group, manager_group = ensure_roles()
    User = get_user_model()
    accounts = (
        (CASHIER_USERNAME, cashier_password, cashier_group, "Demo", "Cashier"),
        (MANAGER_USERNAME, manager_password, manager_group, "Demo", "Manager"),
    )
    for username, password, group, first, last in accounts:
        user, _ = User.objects.get_or_create(username=username)
        user.first_name, user.last_name = first, last
        user.is_active, user.is_staff, user.is_superuser = True, False, False
        user.set_password(password)
        user.save()
        user.groups.set([group])
    return (
        User.objects.get(username=CASHIER_USERNAME),
        User.objects.get(username=MANAGER_USERNAME),
    )
