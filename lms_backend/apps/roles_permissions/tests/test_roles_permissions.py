from datetime import timedelta
import uuid

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.test import APIClient, APIRequestFactory, force_authenticate
from rest_framework.views import APIView

from apps.staff.models import Course
from apps.students.models import Enrollment
from apps.roles_permissions.models import Permission, Role, RolePermission, UserRole
from apps.roles_permissions.roles_permissions__permissions import (
    get_primary_role,
    get_user_role_codes,
    IsStaff,
    is_admin_user,
    is_staff_or_admin_user,
    user_has_permission,
)

User = get_user_model()


class RoleBasedPermissionUnitTests(TestCase):
    def setUp(self):
        uid = uuid.uuid4().hex[:6]
        self.admin = User.objects.create_superuser(
            email=f'admin_{uid}@test.local',
            username=f'admin_{uid}',
            password='Password123!',
            first_name='Super',
            last_name='Admin',
        )
        self.staff = User.objects.create_user(
            email=f'staff_{uid}@test.local',
            username=f'staff_{uid}',
            password='Password123!',
            first_name='Staff',
            last_name='Member',
            is_staff=True,
        )
        self.instructor = User.objects.create_user(
            email=f'inst_{uid}@test.local',
            username=f'inst_{uid}',
            password='Password123!',
            first_name='Course',
            last_name='Instructor',
            is_staff=False,
        )
        self.student = User.objects.create_user(
            email=f'student_{uid}@test.local',
            username=f'student_{uid}',
            password='Password123!',
            first_name='Demo',
            last_name='Student',
        )
        self.inst_role = Role.objects.create(name='Instructor', code='INSTRUCTOR', is_active=True)
        self.staff_role = Role.objects.create(name='Staff', code='STAFF', is_active=True)
        self.student_role = Role.objects.create(name='Student', code='STUDENT', is_active=True)
        UserRole.objects.create(user=self.staff, role=self.staff_role, assigned_by=self.admin)
        UserRole.objects.create(user=self.student, role=self.student_role, assigned_by=self.admin)
        self.admin_role = Role.objects.create(name='Administrator', code='ADMIN', is_active=True)
        self.perm_grade = Permission.objects.create(
            name='Grade Assignments',
            code='assignment.grade',
            module='assignments',
        )
        RolePermission.objects.create(role=self.inst_role, permission=self.perm_grade)
        UserRole.objects.create(user=self.instructor, role=self.inst_role, assigned_by=self.admin)

    def test_role_resolution_and_is_staff_does_not_grant_admin(self):
        self.assertTrue(is_admin_user(self.admin))
        self.assertTrue(is_staff_or_admin_user(self.admin))
        self.assertEqual(get_primary_role(self.admin), 'admin')

        self.assertFalse(is_admin_user(self.staff))
        self.assertTrue(is_staff_or_admin_user(self.staff))
        self.assertEqual(get_primary_role(self.staff), 'staff')

        self.assertFalse(is_admin_user(self.instructor))
        self.assertTrue(is_staff_or_admin_user(self.instructor))
        self.assertEqual(get_primary_role(self.instructor), 'staff')
        self.assertIn('staff', get_user_role_codes(self.instructor))
        self.assertNotIn('instructor', get_user_role_codes(self.instructor))

        self.assertFalse(is_admin_user(self.student))
        self.assertFalse(is_staff_or_admin_user(self.student))
        self.assertEqual(get_primary_role(self.student), 'student')

    def test_granular_permission_and_expired_or_inactive_role(self):
        self.assertTrue(user_has_permission(self.admin, 'anything.at.all'))
        self.assertTrue(user_has_permission(self.instructor, 'assignment.grade'))
        self.assertFalse(user_has_permission(self.instructor, 'payment.refund'))
        self.assertFalse(user_has_permission(self.student, 'assignment.grade'))

        # Expired UserRole revokes elevated role & permission
        ur = UserRole.objects.get(user=self.instructor, role=self.inst_role)
        ur.expires_at = timezone.now() - timedelta(minutes=5)
        ur.save(update_fields=['expires_at'])
        self.assertFalse(is_staff_or_admin_user(self.instructor))
        self.assertFalse(user_has_permission(self.instructor, 'assignment.grade'))

        # Restoring expiry and deactivating Role also revokes access
        ur.expires_at = timezone.now() + timedelta(days=1)
        ur.save(update_fields=['expires_at'])
        self.assertTrue(user_has_permission(self.instructor, 'assignment.grade'))

        self.inst_role.is_active = False
        self.inst_role.save(update_fields=['is_active'])
        self.assertFalse(is_staff_or_admin_user(self.instructor))
        self.assertFalse(user_has_permission(self.instructor, 'assignment.grade'))

    def test_granular_permissions_gate_reads_and_preserve_401_403_behavior(self):
        class GradeReportView(APIView):
            permission_classes = [IsStaff]
            required_permission = 'assignment.grade'

            def get(self, request):
                return Response({'ok': True})

        endpoint = GradeReportView.as_view()
        factory = APIRequestFactory()

        anonymous_response = endpoint(factory.get('/grade-report/'))
        self.assertEqual(anonymous_response.status_code, status.HTTP_401_UNAUTHORIZED)

        permitted_request = factory.get('/grade-report/')
        force_authenticate(permitted_request, user=self.instructor)
        self.assertEqual(endpoint(permitted_request).status_code, status.HTTP_200_OK)

        other_role_request = factory.get('/grade-report/')
        force_authenticate(other_role_request, user=self.staff)
        self.assertEqual(endpoint(other_role_request).status_code, status.HTTP_403_FORBIDDEN)

        student_request = factory.get('/grade-report/')
        force_authenticate(student_request, user=self.student)
        self.assertEqual(endpoint(student_request).status_code, status.HTTP_403_FORBIDDEN)


class RoleBasedEndpointAccessTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        uid = uuid.uuid4().hex[:6]
        self.admin = User.objects.create_superuser(
            email=f'rbac_admin_{uid}@test.local',
            username=f'rbac_admin_{uid}',
            password='Password123!',
            first_name='RBAC',
            last_name='Admin',
        )
        self.staff = User.objects.create_user(
            email=f'rbac_staff_{uid}@test.local',
            username=f'rbac_staff_{uid}',
            password='Password123!',
            first_name='RBAC',
            last_name='Staff',
            is_staff=True,
        )
        self.student_a = User.objects.create_user(
            email=f'rbac_stu_a_{uid}@test.local',
            username=f'rbac_stu_a_{uid}',
            password='Password123!',
            first_name='Student',
            last_name='A',
        )
        self.student_b = User.objects.create_user(
            email=f'rbac_stu_b_{uid}@test.local',
            username=f'rbac_stu_b_{uid}',
            password='Password123!',
            first_name='Student',
            last_name='B',
        )

        self.course = Course.objects.create(
            instructor=self.staff,
            title='RBAC Course',
            slug=f'rbac-course-{uid}',
            status='published',
            approval_status='approved',
        )
        self.enrollment_a = Enrollment.objects.create(student=self.student_a, course=self.course, status='active')
        student_role, _ = Role.objects.get_or_create(code='STUDENT', defaults={'name': 'Student', 'is_active': True})
        UserRole.objects.get_or_create(user=self.student_a, role=student_role, defaults={'assigned_by': self.admin})
        UserRole.objects.get_or_create(user=self.student_b, role=student_role, defaults={'assigned_by': self.admin})

    def test_student_dashboard_and_progress_require_student_role(self):
        self.assertEqual(
            self.client.get('/student/dashboard/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.client.force_authenticate(user=self.staff)
        self.assertEqual(
            self.client.get('/student/dashboard/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get('/student/progress/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.student_a)
        self.assertEqual(
            self.client.get('/student/dashboard/').status_code,
            status.HTTP_200_OK,
        )

        self.client.force_authenticate(user=self.admin)
        self.assertEqual(
            self.client.get('/student/dashboard/').status_code,
            status.HTTP_200_OK,
        )

    def test_roles_permissions_management_requires_admin_and_my_permissions_works(self):
        # Unauthenticated blocked
        self.assertEqual(self.client.get('/roles-permissions/roles/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/roles-permissions/me/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Student blocked from RBAC management, allowed /me/
        self.client.force_authenticate(user=self.student_a)
        self.client.cookies['zenler_role'] = 'admin'
        self.assertEqual(self.client.get('/roles-permissions/roles/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post('/roles-permissions/roles/', {'name': 'Hacker', 'code': 'HACKER'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        me_student = self.client.get('/roles-permissions/me/')
        self.assertEqual(me_student.status_code, status.HTTP_200_OK)
        self.assertEqual(me_student.data['role'], 'student')

        # Staff has read-only access on roles, denied on writes & user-roles
        self.client.force_authenticate(user=self.staff)
        self.assertEqual(self.client.get('/roles-permissions/roles/').status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post('/roles-permissions/roles/', {'name': 'StaffRole', 'code': 'STAFF_ROLE'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.get('/roles-permissions/user-roles/').status_code, status.HTTP_403_FORBIDDEN)

        # Admin can create role with permissions array and assign to user
        self.client.force_authenticate(user=self.admin)
        create_res = self.client.post(
            '/roles-permissions/roles/',
            {
                'name': 'Academic Reviewer',
                'code': 'ACADEMIC_REVIEWER',
                'description': 'Reviews submissions',
                'permissions': ['assignment.grade', 'reports.view'],
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(set(create_res.data['permissions']), {'assignment.grade', 'reports.view'})

        # The old Instructor role cannot be recreated; teaching access is now Staff.
        legacy_role_res = self.client.post(
            '/roles-permissions/roles/',
            {'name': 'Instructor', 'code': 'INSTRUCTOR'},
            format='json',
        )
        self.assertEqual(legacy_role_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_role_cannot_grant_root_access_or_assign_admin_roles(self):
        uid = uuid.uuid4().hex[:6]
        ordinary_admin = User.objects.create_user(
            email=f"ordinary_admin_{uid}@test.local",
            username=f"ordinary_admin_{uid}",
            password="Password123!",
            first_name="Ordinary",
            last_name="Admin",
        )
        admin_role = Role.objects.create(name="Administrator", code="ADMIN", is_active=True)
        UserRole.objects.create(user=ordinary_admin, role=admin_role, assigned_by=self.admin)

        self.client.force_authenticate(user=ordinary_admin)
        root_permission = self.client.patch(
            f"/roles-permissions/roles/{admin_role.pk}/",
            {"permissions": ["all_access"]},
            format="json",
        )
        self.assertEqual(root_permission.status_code, status.HTTP_400_BAD_REQUEST)

        assign_admin = self.client.post(
            "/roles-permissions/user-roles/",
            {"user": self.student_a.pk, "role": admin_role.pk},
            format="json",
        )
        self.assertEqual(assign_admin.status_code, status.HTTP_400_BAD_REQUEST)

        self.client.force_authenticate(user=self.admin)
        superuser_assignment = self.client.post(
            "/roles-permissions/user-roles/",
            {"user": self.student_a.pk, "role": admin_role.pk},
            format="json",
        )
        self.assertEqual(superuser_assignment.status_code, status.HTTP_201_CREATED)

    def test_accounts_and_staff_endpoints_enforce_roles(self):
        # Unauthenticated requests are rejected before role checks.
        self.assertEqual(self.client.get('/accounts/users/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/staff/dashboard/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(
            self.client.post(f'/accounts/users/{self.student_a.id}/toggle-active/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Student cannot toggle active status or access staff/audit/marketing endpoints
        self.client.force_authenticate(user=self.student_a)
        self.assertEqual(
            self.client.post(f'/accounts/users/{self.student_b.id}/toggle-active/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.get('/staff/dashboard/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/staff/clients/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/admin/audit-logs/audit-logs/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/admin/email-marketing/email-campaigns/').status_code, status.HTTP_403_FORBIDDEN)

        # Staff can view the staff dashboard and toggle student active, but cannot read Admin audit logs.
        self.client.force_authenticate(user=self.staff)
        self.assertEqual(self.client.get('/staff/dashboard/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get('/admin/audit-logs/audit-logs/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(f'/accounts/users/{self.student_b.id}/toggle-active/').status_code,
            status.HTTP_200_OK,
        )

        # Admin access to staff-panel APIs is denied even though other staff endpoints allow admins.
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.get('/staff/dashboard/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/staff/monthly-analytics/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/staff/clients/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/admin/audit-logs/audit-logs/').status_code, status.HTTP_200_OK)

    def test_enrollments_isolation(self):
        # Student cannot revoke enrollments
        self.client.force_authenticate(user=self.student_a)
        self.assertEqual(
            self.client.post(f'/student/enrollments/enrollments/{self.enrollment_a.id}/revoke/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Staff/Admin can revoke enrollment
        self.client.force_authenticate(user=self.staff)
        revoke_res = self.client.post(f'/student/enrollments/enrollments/{self.enrollment_a.id}/revoke/')
        self.assertEqual(revoke_res.status_code, status.HTTP_200_OK)
        self.enrollment_a.refresh_from_db()
        self.assertEqual(self.enrollment_a.status, 'cancelled')
