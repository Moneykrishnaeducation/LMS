"""Idempotent reward awarding for student learning activities."""

from django.contrib.auth import get_user_model
from django.db import transaction

from admin.models import RewardRule, RewardTransaction


@transaction.atomic
def award_learning_stars(*, user, code, reference, description=None):
    """Award a configured rule once per user/reference. Returns the transaction or None."""
    if not user or not reference:
        return None

    # Serialize concurrent award attempts for the same student.
    get_user_model().objects.select_for_update().filter(pk=user.pk).exists()
    rule = RewardRule.objects.filter(code=code, is_active=True, points__gt=0).first()
    if not rule:
        return None

    existing = RewardTransaction.objects.filter(user=user, reference=reference).first()
    if existing:
        return existing

    return RewardTransaction.objects.create(
        user=user,
        transaction_type=RewardTransaction.TransactionType.CREDIT,
        points=rule.points,
        description=description or rule.name,
        reference=reference,
    )
