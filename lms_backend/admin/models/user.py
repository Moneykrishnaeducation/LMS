"""Centralized LMS user identity model."""

from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        ADMIN = "admin", "Admin"
        STAFF = "staff", "Staff"
        STUDENT = "student", "Student"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, blank=True, db_index=True)

    class Meta:
        db_table = "users"
        ordering = ("id",)

    def __str__(self):
        return self.get_full_name() or self.username
