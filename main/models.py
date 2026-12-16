from decimal import Decimal

from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.db import models, transaction
from django.utils import timezone


class Customer(models.Model):
    user = models.OneToOneField(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='customer_profile',
    )
    full_name = models.CharField(max_length=150)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=20)
    address = models.TextField()
    date_of_birth = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['full_name']

    def __str__(self):
        return self.full_name


class BankAccount(models.Model):
    ACCOUNT_TYPES = [
        ('savings', 'Savings'),
        ('current', 'Current'),
        ('fixed', 'Fixed Deposit'),
    ]
    STATUSES = [
        ('active', 'Active'),
        ('frozen', 'Frozen'),
        ('closed', 'Closed'),
    ]

    customer = models.ForeignKey(
        Customer,
        on_delete=models.CASCADE,
        related_name='accounts',
    )
    account_number = models.CharField(max_length=20, unique=True)
    account_type = models.CharField(max_length=20, choices=ACCOUNT_TYPES)
    balance = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    status = models.CharField(max_length=20, choices=STATUSES, default='active')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['account_number']

    def __str__(self):
        return f'{self.account_number} ({self.customer.full_name})'

    def clean(self):
        super().clean()
        if self.balance < 0:
            raise ValidationError({'balance': 'Balance cannot be negative.'})

    @transaction.atomic
    def create_transaction(
        self,
        transaction_type,
        amount,
        description='',
        destination_account=None,
    ):
        amount = Decimal(amount)
        if amount <= 0:
            raise ValidationError({'amount': 'Amount must be greater than zero.'})

        account_ids = [self.pk]
        if destination_account:
            account_ids.append(destination_account.pk)

        locked_accounts = {
            account.pk: account
            for account in BankAccount.objects.select_for_update()
            .filter(pk__in=account_ids)
            .order_by('pk')
        }
        source = locked_accounts[self.pk]

        if source.status != 'active':
            raise ValidationError({'account': 'Only active accounts can transact.'})

        destination = None
        if transaction_type == 'transfer':
            if destination_account is None:
                raise ValidationError(
                    {'destination_account': 'A destination account is required.'}
                )
            if destination_account.pk == source.pk:
                raise ValidationError(
                    {'destination_account': 'The destination must be another account.'}
                )
            destination = locked_accounts[destination_account.pk]
            if destination.status != 'active':
                raise ValidationError(
                    {'destination_account': 'The destination account is not active.'}
                )

        if transaction_type in ('withdrawal', 'transfer'):
            if source.balance < amount:
                raise ValidationError(
                    {'amount': 'Insufficient funds for this transaction.'}
                )

        if transaction_type == 'deposit':
            source.balance += amount
        elif transaction_type == 'withdrawal':
            source.balance -= amount
        elif transaction_type == 'transfer':
            source.balance -= amount
            destination.balance += amount
        else:
            raise ValidationError(
                {'transaction_type': 'Unknown transaction type.'}
            )

        source.save(update_fields=['balance'])
        if destination:
            destination.save(update_fields=['balance'])

        return Transaction.objects.create(
            account=source,
            transaction_type=transaction_type,
            amount=amount,
            destination_account=destination,
            balance_after=source.balance,
            description=description,
        )


class Transaction(models.Model):
    TRANSACTION_TYPES = [
        ('deposit', 'Deposit'),
        ('withdrawal', 'Withdrawal'),
        ('transfer', 'Transfer'),
    ]

    account = models.ForeignKey(
        BankAccount,
        on_delete=models.PROTECT,
        related_name='transactions',
    )
    transaction_type = models.CharField(max_length=20, choices=TRANSACTION_TYPES)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    destination_account = models.ForeignKey(
        BankAccount,
        on_delete=models.PROTECT,
        related_name='incoming_transfers',
        null=True,
        blank=True,
    )
    balance_after = models.DecimalField(max_digits=14, decimal_places=2)
    description = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.get_transaction_type_display()} {self.amount}'

    def clean(self):
        super().clean()
        if self.amount <= 0:
            raise ValidationError({'amount': 'Amount must be greater than zero.'})
        if self.transaction_type == 'transfer' and not self.destination_account:
            raise ValidationError(
                {'destination_account': 'A destination account is required.'}
            )
        if self.destination_account == self.account:
            raise ValidationError(
                {'destination_account': 'The destination must be another account.'}
            )


class Loan(models.Model):
    STATUSES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('closed', 'Closed'),
    ]

    customer = models.ForeignKey(
        Customer,
        on_delete=models.CASCADE,
        related_name='loans',
    )
    loan_number = models.CharField(max_length=20, unique=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    purpose = models.CharField(max_length=255)
    term_months = models.PositiveIntegerField()
    annual_interest_rate = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    monthly_payment = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )
    disbursement_account = models.ForeignKey(
        BankAccount,
        on_delete=models.PROTECT,
        related_name='loans',
        null=True,
        blank=True,
    )
    status = models.CharField(max_length=20, choices=STATUSES, default='pending')
    applied_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_loans',
    )

    class Meta:
        ordering = ['-applied_at']

    def __str__(self):
        return f'{self.loan_number} - {self.customer.full_name}'

    def clean(self):
        super().clean()
        if self.amount <= 0:
            raise ValidationError({'amount': 'Loan amount must be greater than zero.'})
        if self.term_months <= 0:
            raise ValidationError(
                {'term_months': 'Loan term must be greater than zero.'}
            )
        if self.annual_interest_rate < 0:
            raise ValidationError(
                {'annual_interest_rate': 'Interest rate cannot be negative.'}
            )
        if self.disbursement_account and (
            self.disbursement_account.customer != self.customer
        ):
            raise ValidationError(
                {'disbursement_account': 'Use an account owned by this customer.'}
            )

    def save(self, *args, **kwargs):
        if self.amount and self.term_months:
            monthly_rate = self.annual_interest_rate / Decimal('1200')
            if monthly_rate:
                factor = (1 + monthly_rate) ** self.term_months
                payment = self.amount * monthly_rate * factor / (factor - 1)
            else:
                payment = self.amount / self.term_months
            self.monthly_payment = payment.quantize(Decimal('0.01'))
        super().save(*args, **kwargs)

    def approve(self, reviewer):
        self.status = 'approved'
        self.reviewed_at = timezone.now()
        self.reviewed_by = reviewer
        self.save(update_fields=[
            'status',
            'reviewed_at',
            'reviewed_by',
            'monthly_payment',
        ])
