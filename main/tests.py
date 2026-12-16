from datetime import date
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.test import TestCase
from django.urls import reverse

from .models import BankAccount, Customer, Transaction
from .templatetags.main_extras import inr


class BankAccountTransactionTests(TestCase):
    def setUp(self):
        self.customer = Customer.objects.create(
            full_name='Test Customer',
            email='customer@example.com',
            phone='555-0100',
            address='1 Test Street',
            date_of_birth=date(1990, 1, 1),
        )
        self.source = BankAccount.objects.create(
            customer=self.customer,
            account_number='ACC-100',
            account_type='savings',
            balance=Decimal('1000.00'),
        )
        self.destination = BankAccount.objects.create(
            customer=self.customer,
            account_number='ACC-200',
            account_type='current',
            balance=Decimal('250.00'),
        )

    def test_deposit_updates_balance_and_creates_transaction(self):
        transaction = self.source.create_transaction(
            transaction_type='deposit',
            amount=Decimal('125.50'),
            description='Test deposit',
        )

        self.source.refresh_from_db()
        self.assertEqual(self.source.balance, Decimal('1125.50'))
        self.assertEqual(transaction.balance_after, Decimal('1125.50'))
        self.assertEqual(Transaction.objects.count(), 1)

    def test_transfer_updates_both_accounts(self):
        self.source.create_transaction(
            transaction_type='transfer',
            amount=Decimal('300.00'),
            destination_account=self.destination,
        )

        self.source.refresh_from_db()
        self.destination.refresh_from_db()
        self.assertEqual(self.source.balance, Decimal('700.00'))
        self.assertEqual(self.destination.balance, Decimal('550.00'))

    def test_insufficient_funds_does_not_create_transaction(self):
        with self.assertRaises(ValidationError):
            self.source.create_transaction(
                transaction_type='withdrawal',
                amount=Decimal('1200.00'),
            )

        self.source.refresh_from_db()
        self.assertEqual(self.source.balance, Decimal('1000.00'))
        self.assertEqual(Transaction.objects.count(), 0)


class DashboardTests(TestCase):
    def test_dashboard_requires_staff_login(self):
        response = self.client.get(reverse('main:dashboard'))
        self.assertEqual(response.status_code, 302)
        self.assertIn(reverse('main:login'), response.url)

    def test_staff_can_view_dashboard(self):
        staff = User.objects.create_user(
            username='staff',
            password='test-password',
            is_staff=True,
        )
        self.client.force_login(staff)

        response = self.client.get(reverse('main:dashboard'))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Good day')

    def test_staff_can_view_all_bank_pages(self):
        staff = User.objects.create_user(
            username='bank_staff',
            password='test-password',
            is_staff=True,
        )
        self.client.force_login(staff)

        for route_name in (
            'main:dashboard',
            'main:customer_list',
            'main:account_list',
            'main:transaction_list',
            'main:loan_list',
        ):
            with self.subTest(route_name=route_name):
                response = self.client.get(reverse(route_name))
                self.assertEqual(response.status_code, 200)


class FrontendTests(TestCase):
    def test_task_page_is_available(self):
        response = self.client.get(reverse('main:todo_list'))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'TaskFlow')
        self.assertContains(response, 'Nexus AI')

    def test_indian_currency_formatting(self):
        self.assertEqual(inr('1234567.89'), '12,34,567.89')


class BankLoginTests(TestCase):
    def setUp(self):
        self.staff = User.objects.create_user(
            username='bank_staff',
            password='test-password',
            is_staff=True,
        )

    def test_login_page_is_available(self):
        response = self.client.get(reverse('main:login'))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Staff sign in')
        self.assertContains(response, 'Nexus AI')

    def test_admin_login_page_has_robot_guide(self):
        response = self.client.get('/admin/login/')
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Nexus AI')

    def test_staff_can_login_and_reach_dashboard(self):
        response = self.client.post(
            reverse('main:login'),
            {
                'username': self.staff.username,
                'password': 'test-password',
                'next': reverse('main:dashboard'),
            },
        )
        self.assertRedirects(response, reverse('main:dashboard'))

    def test_authenticated_staff_opening_login_redirects_to_dashboard(self):
        self.client.force_login(self.staff)
        response = self.client.get(reverse('main:login'))
        self.assertRedirects(response, reverse('main:dashboard'))

    def test_staff_logout_uses_post_and_redirects_to_login(self):
        self.client.force_login(self.staff)

        response = self.client.post(reverse('main:logout'))

        self.assertRedirects(response, reverse('main:login'))
        self.assertNotIn('_auth_user_id', self.client.session)

    def test_logout_link_is_a_csrf_protected_post_form(self):
        self.client.force_login(self.staff)

        response = self.client.get(reverse('main:dashboard'))

        self.assertContains(response, 'method="post"')
        self.assertContains(response, 'name="csrfmiddlewaretoken"')

    def test_non_staff_cannot_login(self):
        regular_user = User.objects.create_user(
            username='regular',
            password='test-password',
        )
        response = self.client.post(
            reverse('main:login'),
            {
                'username': regular_user.username,
                'password': 'test-password',
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Please enter the correct username and password')
