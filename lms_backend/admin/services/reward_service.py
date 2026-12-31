"""Idempotent reward awarding for student learning activities."""

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction

from admin.models import RewardRule, RewardTransaction


@transaction.atomic
def award_learning_stars(*, user, code, reference, description=None):
    """Award a configured rule once per user/reference, including concurrent calls."""
    if not user or not reference:
        return None

    # Serialize normal requests for one student. The database constraint below is
    # the final protection if another writer does not take this lock.
    get_user_model().objects.select_for_update().filter(pk=user.pk).exists()
    rule = RewardRule.objects.filter(code=code, is_active=True, points__gt=0).first()
    if not rule:
        return None

    existing = RewardTransaction.objects.filter(user=user, reference=reference).first()
    if existing:
        return existing

    try:
        # A nested atomic block creates a savepoint so a uniqueness conflict can
        # be recovered without marking the outer transaction as broken.
        with transaction.atomic():
            return RewardTransaction.objects.create(
                user=user,
                transaction_type=RewardTransaction.TransactionType.CREDIT,
                points=rule.points,
                description=description or rule.name,
                reference=reference,
            )
    except IntegrityError:
        return RewardTransaction.objects.filter(user=user, reference=reference).first()
