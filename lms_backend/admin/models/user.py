"""Centralized identity for all LMS users."""

from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        ADMIN = "admin", "Admin"
        STAFF = "staff", "Staff"
        STUDENT = "student", "Student"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, blank=True, db_index=True)
    phone_number = models.CharField(max_length=25, blank=True)
    avatar_url = models.URLField(max_length=1000, blank=True)
    is_email_verified = models.BooleanField(default=False)
    created_by = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="created_users")

    class Meta:
        db_table = "users"
        ordering = ("id",)

    def __str__(self):
        return self.get_full_name() or self.username
