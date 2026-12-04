from datetime import timedelta
import uuid

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.test import APIClient, APIRequestFactory, force_authenticate
from rest_framework.views import APIView

from apps.coupons.models import Coupon
from apps.courses.models import Course
from apps.enrollments.models import Enrollment
from apps.payments.models import Order
from apps.roles_permissions.models import Permission, Role, RolePermission, UserRole
from apps.roles_permissions.permissions import (
    get_primary_role,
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
        self.assertEqual(get_primary_role(self.instructor), 'instructor')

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
        self.order_a = Order.objects.create(
            user=self.student_a,
            order_number=f'ORD-A-{uid}',
            total_amount=99.00,
            status='completed',
        )
        self.order_b = Order.objects.create(
            user=self.student_b,
            order_number=f'ORD-B-{uid}',
            total_amount=149.00,
            status='completed',
        )
        self.coupon = Coupon.objects.create(
            code=f'SAVE{uid.upper()}',
            discount_type='percentage',
            discount_value=20.00,
            valid_from=timezone.now() - timedelta(days=1),
            valid_until=timezone.now() + timedelta(days=30),
        )

    def test_roles_permissions_management_requires_admin_and_my_permissions_works(self):
        # Unauthenticated blocked
        self.assertEqual(self.client.get('/api/v1/roles-permissions/roles/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/api/v1/roles-permissions/me/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Student blocked from RBAC management, allowed /me/
        self.client.force_authenticate(user=self.student_a)
        self.client.cookies['zenler_role'] = 'admin'
        self.assertEqual(self.client.get('/api/v1/roles-permissions/roles/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post('/api/v1/roles-permissions/roles/', {'name': 'Hacker', 'code': 'HACKER'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        me_student = self.client.get('/api/v1/roles-permissions/me/')
        self.assertEqual(me_student.status_code, status.HTTP_200_OK)
        self.assertEqual(me_student.data['role'], 'student')

        # Staff has read-only access on roles, denied on writes & user-roles
        self.client.force_authenticate(user=self.staff)
        self.assertEqual(self.client.get('/api/v1/roles-permissions/roles/').status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post('/api/v1/roles-permissions/roles/', {'name': 'StaffRole', 'code': 'STAFF_ROLE'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.get('/api/v1/roles-permissions/user-roles/').status_code, status.HTTP_403_FORBIDDEN)

        # Admin can create role with permissions array and assign to user
        self.client.force_authenticate(user=self.admin)
        create_res = self.client.post(
            '/api/v1/roles-permissions/roles/',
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

    def test_accounts_and_staff_endpoints_enforce_roles(self):
        # Unauthenticated requests are rejected before role checks.
        self.assertEqual(self.client.get('/api/v1/accounts/users/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/api/v1/staff/dashboard/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(
            self.client.post(f'/api/v1/accounts/users/{self.student_a.id}/toggle-active/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Student cannot toggle active status or access staff/audit/marketing endpoints
        self.client.force_authenticate(user=self.student_a)
        self.assertEqual(
            self.client.post(f'/api/v1/accounts/users/{self.student_b.id}/toggle-active/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.get('/api/v1/staff/dashboard/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/v1/staff/clients/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/v1/audit-logs/audit-logs/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/v1/email-marketing/email-campaigns/').status_code, status.HTTP_403_FORBIDDEN)

        # Staff can view staff dashboard & audit logs, and toggle student active
        self.client.force_authenticate(user=self.staff)
        self.assertEqual(self.client.get('/api/v1/staff/dashboard/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get('/api/v1/audit-logs/audit-logs/').status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post(f'/api/v1/accounts/users/{self.student_b.id}/toggle-active/').status_code,
            status.HTTP_200_OK,
        )

        # Admin access to staff-panel APIs is denied even though other staff endpoints allow admins.
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.get('/api/v1/staff/dashboard/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/v1/staff/monthly-analytics/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/v1/staff/clients/').status_code, status.HTTP_403_FORBIDDEN)

    def test_enrollments_coupons_and_payments_isolation(self):
        # Student cannot revoke enrollments or create coupons
        self.client.force_authenticate(user=self.student_a)
        self.assertEqual(
            self.client.post(f'/api/v1/enrollments/enrollments/{self.enrollment_a.id}/revoke/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post('/api/v1/coupons/coupons/', {'code': 'FREE100', 'discount_value': 100}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.get('/api/v1/coupons/coupons/').status_code, status.HTTP_200_OK)

        # Student sees only own orders and cannot create fake orders
        orders_res = self.client.get('/api/v1/payments/orders/')
        self.assertEqual(orders_res.status_code, status.HTTP_200_OK)
        results = orders_res.data.get('results', orders_res.data)
        self.assertEqual([o['id'] for o in results], [self.order_a.id])
        self.assertEqual(
            self.client.post(
                '/api/v1/payments/orders/',
                {'user': self.student_a.id, 'order_number': 'FAKE-1', 'total_amount': 0},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Staff/Admin sees all orders and can revoke enrollment
        self.client.force_authenticate(user=self.staff)
        staff_orders = self.client.get('/api/v1/payments/orders/')
        self.assertEqual(staff_orders.status_code, status.HTTP_200_OK)
        staff_results = staff_orders.data.get('results', staff_orders.data)
        self.assertEqual({o['id'] for o in staff_results}, {self.order_a.id, self.order_b.id})

        revoke_res = self.client.post(f'/api/v1/enrollments/enrollments/{self.enrollment_a.id}/revoke/')
        self.assertEqual(revoke_res.status_code, status.HTTP_200_OK)
        self.enrollment_a.refresh_from_db()
        self.assertEqual(self.enrollment_a.status, 'cancelled')
