import re
from django.core.exceptions import ValidationError
from django.utils.translation import gettext as _


class StrongPasswordValidator:
    """
    Require passwords to contain at least one letter, one digit, and one symbol,
    and disallow whitespace characters.
    """

    def validate(self, password, user=None):
        if not password:
            return

        if re.search(r'\s', password):
            raise ValidationError(
                _('Password must not contain spaces.'),
                code='password_no_spaces',
            )

        missing = []
        if not re.search(r'[A-Za-z]', password):
            missing.append('one letter')
        if not re.search(r'\d', password):
            missing.append('one number')
        if not re.search(r'[^A-Za-z0-9\s]', password):
            missing.append('one symbol (e.g. !@#$%^&*)')

        if missing:
            if len(missing) == 1:
                req_text = missing[0]
            elif len(missing) == 2:
                req_text = f'{missing[0]} and {missing[1]}'
            else:
                req_text = f'{missing[0]}, {missing[1]}, and {missing[2]}'
            raise ValidationError(
                _(f'Password must contain at least {req_text}.'),
                code='password_too_weak',
            )

    def get_help_text(self):
        return _(
            'Your password must contain at least one letter, one number, and one symbol (e.g. !@#$%^&*), with no spaces.'
        )
