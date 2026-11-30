"""Fictional demo customers (data-model.md, Demo dataset: Customer; FR-015)."""

from customers.services import create_customer

NAMES = (
    "Juan Dela Cruz",
    "Maria Clara Reyes",
    "Jose Rizalino Santos",
    "Andrea Bautista",
    "Paolo Mendoza",
    "Katrina Villanueva",
    "Miguel Ramos",
    "Bea Castillo",
    "Carlo Navarro",
    "Patricia Lim",
    "Rafael Aquino",
    "Sofia Gonzales",
)


def seed_customers():
    """Creates the demo customers with ``0917-555-01xx`` numbers.

    Side effects: one Customer row each. Returns them in ``NAMES`` order.
    """
    return [
        create_customer(
            full_name=name,
            phone_number=f"0917-555-01{index:02d}",
            notes="Demo customer (fictional).",
        )
        for index, name in enumerate(NAMES, start=1)
    ]
