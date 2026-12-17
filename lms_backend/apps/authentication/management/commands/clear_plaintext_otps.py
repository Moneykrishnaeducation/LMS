from django.core.management.base import BaseCommand
from apps.authentication.models import PasswordResetToken, TwoFactorChallenge


class Command(BaseCommand):
    help = 'Clear legacy plaintext OTP values while preserving their password hashes.'

    def handle(self, *args, **options):
        reset_count = PasswordResetToken.objects.exclude(otp_code='').update(otp_code='')
        challenge_count = TwoFactorChallenge.objects.exclude(otp_code='').update(otp_code='')
        self.stdout.write(self.style.SUCCESS(
            f'Cleared plaintext OTP values: {reset_count} password-reset tokens, '
            f'{challenge_count} two-factor challenges.'
        ))
