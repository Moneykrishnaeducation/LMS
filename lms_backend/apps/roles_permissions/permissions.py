"""
Compatibility exports for the canonical LMS role-based access-control module.

All application views should import permissions from
``apps.roles_permissions.roles_permissions__permissions``. This module remains
available for older imports while ensuring both import paths use identical
role resolution and permission rules.
"""

from .roles_permissions__permissions import *  # noqa: F401,F403
