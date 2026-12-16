from django.urls import path

from . import views

app_name = 'main'

urlpatterns = [
    path('login/', views.BankLoginView.as_view(), name='login'),
    path('logout/', views.BankLogoutView.as_view(), name='logout'),
    path('tasks/', views.todo_list, name='todo_list'),
    path('', views.dashboard, name='dashboard'),
    path('customers/', views.customer_list, name='customer_list'),
    path('customers/<int:pk>/', views.customer_detail, name='customer_detail'),
    path('accounts/', views.account_list, name='account_list'),
    path('accounts/<int:pk>/', views.account_detail, name='account_detail'),
    path('transactions/', views.transaction_list, name='transaction_list'),
    path('loans/', views.loan_list, name='loan_list'),
]
