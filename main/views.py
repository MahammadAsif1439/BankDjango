from django.contrib.admin.forms import AdminAuthenticationForm
from django.contrib.admin.views.decorators import staff_member_required
from django.contrib.auth.views import LoginView, LogoutView
from django.db.models import Count, Sum
from django.shortcuts import get_object_or_404, render

from .models import BankAccount, Customer, Loan, Transaction


bank_staff_required = staff_member_required(login_url='main:login')


class BankLoginView(LoginView):
    authentication_form = AdminAuthenticationForm
    template_name = 'main/login.html'
    redirect_authenticated_user = True

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['next'] = self.get_redirect_url()
        return context


class BankLogoutView(LogoutView):
    next_page = 'main:login'


def todo_list(request):
    return render(request, 'main/todo.html')


@bank_staff_required
def dashboard(request):
    context = {
        'customer_count': Customer.objects.count(),
        'account_count': BankAccount.objects.count(),
        'total_balance': BankAccount.objects.aggregate(
            total=Sum('balance')
        )['total'] or 0,
        'pending_loans': Loan.objects.filter(status='pending').count(),
        'recent_transactions': Transaction.objects.select_related(
            'account',
            'account__customer',
            'destination_account',
        )[:8],
        'account_statuses': BankAccount.objects.values('status').annotate(
            count=Count('id')
        ),
    }
    return render(request, 'main/dashboard.html', context)


@bank_staff_required
def customer_list(request):
    customers = Customer.objects.prefetch_related('accounts').annotate(
        account_count=Count('accounts'),
        total_balance=Sum('accounts__balance'),
    )
    return render(request, 'main/customer_list.html', {'customers': customers})


@bank_staff_required
def customer_detail(request, pk):
    customer = get_object_or_404(
        Customer.objects.prefetch_related('accounts', 'loans'),
        pk=pk,
    )
    return render(request, 'main/customer_detail.html', {'customer': customer})


@bank_staff_required
def account_list(request):
    accounts = BankAccount.objects.select_related('customer')
    return render(request, 'main/account_list.html', {'accounts': accounts})


@bank_staff_required
def account_detail(request, pk):
    account = get_object_or_404(
        BankAccount.objects.select_related('customer'),
        pk=pk,
    )
    transactions = account.transactions.select_related(
        'destination_account'
    )[:20]
    return render(
        request,
        'main/account_detail.html',
        {'account': account, 'transactions': transactions},
    )


@bank_staff_required
def transaction_list(request):
    transactions = Transaction.objects.select_related(
        'account',
        'account__customer',
        'destination_account',
    )
    return render(
        request,
        'main/transaction_list.html',
        {'transactions': transactions},
    )


@bank_staff_required
def loan_list(request):
    loans = Loan.objects.select_related(
        'customer',
        'disbursement_account',
        'reviewed_by',
    )
    return render(request, 'main/loan_list.html', {'loans': loans})
