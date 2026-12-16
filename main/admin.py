from django.contrib import admin
from django.db import transaction
from django.forms import ModelForm
from django.utils import timezone

from .models import BankAccount, Customer, Loan, Transaction


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ('full_name', 'email', 'phone', 'created_at')
    search_fields = ('full_name', 'email', 'phone')
    ordering = ('full_name',)


@admin.register(BankAccount)
class BankAccountAdmin(admin.ModelAdmin):
    list_display = (
        'account_number',
        'customer',
        'account_type',
        'balance',
        'status',
    )
    list_filter = ('account_type', 'status')
    search_fields = ('account_number', 'customer__full_name')
    ordering = ('account_number',)


class TransactionAdminForm(ModelForm):
    class Meta:
        model = Transaction
        fields = '__all__'

    def clean(self):
        cleaned_data = super().clean()
        account = cleaned_data.get('account')
        destination = cleaned_data.get('destination_account')
        transaction_type = cleaned_data.get('transaction_type')
        amount = cleaned_data.get('amount')

        if account and amount and transaction_type:
            if transaction_type == 'transfer' and not destination:
                self.add_error(
                    'destination_account',
                    'A destination account is required for transfers.',
                )
            elif transaction_type == 'transfer' and destination == account:
                self.add_error(
                    'destination_account',
                    'The destination must be another account.',
                )
            elif transaction_type in ('withdrawal', 'transfer'):
                if account.balance < amount:
                    self.add_error('amount', 'Insufficient funds.')
        return cleaned_data


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    form = TransactionAdminForm
    list_display = (
        'created_at',
        'account',
        'transaction_type',
        'amount',
        'destination_account',
        'balance_after',
    )
    list_filter = ('transaction_type', 'created_at')
    search_fields = ('account__account_number', 'description')
    readonly_fields = ('balance_after', 'created_at')
    fields = (
        'account',
        'transaction_type',
        'amount',
        'destination_account',
        'description',
        'balance_after',
        'created_at',
    )

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @transaction.atomic
    def save_model(self, request, obj, form, change):
        if change:
            return
        created = obj.account.create_transaction(
            transaction_type=obj.transaction_type,
            amount=obj.amount,
            description=obj.description,
            destination_account=obj.destination_account,
        )
        obj.pk = created.pk
        obj.balance_after = created.balance_after
        obj.created_at = created.created_at


@admin.register(Loan)
class LoanAdmin(admin.ModelAdmin):
    list_display = (
        'loan_number',
        'customer',
        'amount',
        'term_months',
        'status',
        'applied_at',
    )
    list_filter = ('status', 'applied_at')
    search_fields = ('loan_number', 'customer__full_name')
    actions = ('approve_loans', 'reject_loans')

    @admin.action(description='Approve selected loans')
    def approve_loans(self, request, queryset):
        updated = 0
        for loan in queryset.filter(status='pending'):
            loan.approve(request.user)
            updated += 1
        self.message_user(
            request,
            f'{updated} loan(s) approved.',
        )

    @admin.action(description='Reject selected loans')
    def reject_loans(self, request, queryset):
        updated = queryset.filter(status='pending').update(
            status='rejected',
            reviewed_at=timezone.now(),
            reviewed_by=request.user,
        )
        self.message_user(request, f'{updated} loan(s) rejected.')
