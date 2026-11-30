"""Demo roles seen through the API (spec 011, US2 acceptance scenarios 2 and 3)."""

from unittest import mock

from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from demo.seed.roles import CASHIER_USERNAME, MANAGER_USERNAME
from demo.tests.test_seed_demo import PASSWORDS, run_seed
from sales.models import Sale

User = get_user_model()


@override_settings(DEMO_MODE=True)
@mock.patch.dict("os.environ", PASSWORDS)
class DemoRoleApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        with (
            mock.patch.dict("os.environ", PASSWORDS),
            override_settings(DEMO_MODE=True),
        ):
            run_seed()

    def cancel(self, username):
        sale = Sale.objects.filter(status=Sale.Status.COMPLETED).first()
        self.client.force_authenticate(User.objects.get(username=username))
        return self.client.post(
            f"/api/sales/{sale.pk}/cancel/",
            {"reason": "Demo role check"},
            format="json",
        )

    def test_cashier_cannot_cancel_a_completed_sale(self):
        self.assertEqual(self.cancel(CASHIER_USERNAME).status_code, 403)

    def test_manager_can_cancel_a_completed_sale(self):
        self.assertEqual(self.cancel(MANAGER_USERNAME).status_code, 200)
