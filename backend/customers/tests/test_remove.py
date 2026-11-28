"""remove_customer: delete without history, archive otherwise (008 research R1)."""

from django.core.exceptions import ValidationError
from django.test import TestCase

from customers.models import Customer, CustomerAuditEvent
from customers.services import RemoveOutcome, archive_customer, remove_customer
from customers.tests.factories import (
    make_customer,
    make_finalized_sale,
    make_preorder,
    make_stringing_order,
    make_user,
)
from sales.models import Sale
from sales.services import create_draft_sale
from sales.tests.factories import line, make_product


class RemoveCustomerTests(TestCase):
    def setUp(self):
        self.manager = make_user(permissions=["archive_customer", "delete_customer"])
        self.supervisor = make_user(permissions=["archive_customer"])
        self.customer = make_customer(full_name="Ana Reyes")

    def events(self):
        return list(
            CustomerAuditEvent.objects.filter(
                customer_ref=self.customer.pk
            ).values_list("action", "reason", "performed_by")
        )

    def test_no_history_with_delete_permission_deletes(self):
        outcome, customer = remove_customer(
            self.customer.pk, self.manager, "  Duplicate  "
        )

        self.assertEqual(outcome, RemoveOutcome.DELETED)
        self.assertIsNone(customer)
        self.assertFalse(Customer.objects.filter(pk=self.customer.pk).exists())
        self.assertEqual(self.events(), [("DELETED", "Duplicate", self.manager.pk)])

    def test_no_history_archive_only_user_archives(self):
        outcome, customer = remove_customer(self.customer.pk, self.supervisor, "Old")

        self.assertEqual(outcome, RemoveOutcome.ARCHIVED)
        self.assertFalse(customer.is_active)
        self.assertEqual(self.events(), [("ARCHIVED", "Old", self.supervisor.pk)])

    def test_customers_with_history_are_archived_and_records_stay_linked(self):
        makers = {
            "sale": lambda c: make_finalized_sale(c, self.manager),
            "stringing": lambda c: make_stringing_order(c, self.manager),
            "preorder": lambda c: make_preorder(c, self.manager),
            "draft": lambda c: create_draft_sale(
                user=self.manager, customer=c, items=[line(make_product(), 1)]
            ),
        }
        for name, make in makers.items():
            with self.subTest(history=name):
                customer = make_customer()
                record = make(customer)

                outcome, result = remove_customer(customer.pk, self.manager, "Moved")

                self.assertEqual(outcome, RemoveOutcome.ARCHIVED)
                self.assertFalse(result.is_active)
                record.refresh_from_db()
                self.assertEqual(record.customer_id, customer.pk)

    def test_draft_sale_is_left_untouched(self):
        sale = create_draft_sale(
            user=self.manager, customer=self.customer, items=[line(make_product(), 1)]
        )
        remove_customer(self.customer.pk, self.manager, "Moved")
        sale.refresh_from_db()
        self.assertEqual(sale.status, Sale.Status.DRAFT)
        self.assertEqual(sale.customer_id, self.customer.pk)

    def test_reason_is_required_and_limited(self):
        for reason in ("", "   ", "x" * 501):
            with self.subTest(reason=reason[:5]):
                with self.assertRaises(ValidationError) as ctx:
                    remove_customer(self.customer.pk, self.manager, reason)
                self.assertIn("reason", ctx.exception.message_dict)
        self.assertTrue(Customer.objects.get(pk=self.customer.pk).is_active)
        self.assertEqual(self.events(), [])

    def test_reason_at_limit_is_accepted(self):
        outcome, _ = remove_customer(self.customer.pk, self.supervisor, "x" * 500)
        self.assertEqual(outcome, RemoveOutcome.ARCHIVED)

    def test_already_archived_with_history_is_rejected(self):
        make_finalized_sale(self.customer, self.manager)
        archive_customer(self.customer.pk, self.manager)

        with self.assertRaises(ValidationError):
            remove_customer(self.customer.pk, self.manager, "Again")
        self.assertEqual(len(self.events()), 1)

    def test_already_archived_without_history_is_deleted_by_manager(self):
        archive_customer(self.customer.pk, self.manager)

        outcome, _ = remove_customer(self.customer.pk, self.manager, "Clean up")

        self.assertEqual(outcome, RemoveOutcome.DELETED)
        self.assertFalse(Customer.objects.filter(pk=self.customer.pk).exists())

    def test_unknown_customer(self):
        with self.assertRaises(Customer.DoesNotExist):
            remove_customer(999999, self.manager, "Gone")
