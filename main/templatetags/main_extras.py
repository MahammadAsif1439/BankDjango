from decimal import Decimal, InvalidOperation

from django import template

register = template.Library()


@register.filter
def inr(value):
    try:
        amount = Decimal(str(value)).quantize(Decimal('0.01'))
    except (InvalidOperation, TypeError, ValueError):
        return '0.00'

    if not amount.is_finite():
        return '0.00'

    sign = '-' if amount < 0 else ''
    number = f'{abs(amount):.2f}'
    integer, decimal = number.split('.')

    if len(integer) <= 3:
        grouped = integer
    else:
        grouped = integer[-3:]
        integer = integer[:-3]
        while integer:
            grouped = integer[-2:] + ',' + grouped
            integer = integer[:-2]

    return f'{sign}{grouped}.{decimal}'
