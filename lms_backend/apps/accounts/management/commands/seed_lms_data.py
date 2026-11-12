from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.accounts.models import User, UserProfile
from apps.roles_permissions.models import Role, Permission, RolePermission, UserRole
from apps.organizations.models import Organization, OrganizationUser
from apps.students.models import StudentProfile
from apps.instructors.models import InstructorProfile
from apps.staff.models import StaffProfile
from apps.courses.models import CourseCategory, Course
from apps.lessons.models import CourseSection, CourseLesson


class Command(BaseCommand):
    help = 'Seeds initial LMS data (Roles, Permissions, Super Admin, Demo Instructor, Demo Student, Sample Courses)'

    def handle(self, *args, **options):
        self.stdout.write("Starting LMS database seeding...")

        # 1. Create Roles
        roles_data = [
            ('SUPER_ADMIN', 'Super Administrator', 'Full platform access and management'),
            ('ADMIN', 'Administrator', 'Administrative management and reporting'),
            ('MANAGER', 'Academy Manager', 'Course and student management'),
            ('INSTRUCTOR', 'Instructor', 'Course creation, teaching, and grading'),
            ('SUPPORT_STAFF', 'Support Staff', 'Learner support and ticket handling'),
            ('STUDENT', 'Student / Learner', 'Access purchased courses and community'),
        ]
        roles_dict = {}
        for code, name, desc in roles_data:
            role, created = Role.objects.get_or_create(
                code=code,
                defaults={'name': name, 'description': desc, 'is_active': True}
            )
            roles_dict[code] = role
            status_str = "Created" if created else "Exists"
            self.stdout.write(f"  [{status_str}] Role: {code}")

        # 2. Create Permissions
        perms_data = [
            ('course.view', 'View Courses', 'courses', 'Can view course catalog and details'),
            ('course.create', 'Create Course', 'courses', 'Can create new courses'),
            ('course.update', 'Update Course', 'courses', 'Can update existing courses'),
            ('course.delete', 'Delete Course', 'courses', 'Can delete courses'),
            ('course.publish', 'Publish Course', 'courses', 'Can publish or archive courses'),
            ('student.view', 'View Students', 'students', 'Can view student profiles and enrollments'),
            ('student.update', 'Update Student', 'students', 'Can update student details'),
            ('payment.view', 'View Payments', 'payments', 'Can view financial transactions and orders'),
            ('payment.refund', 'Process Refunds', 'payments', 'Can issue payment refunds'),
            ('staff.manage', 'Manage Staff', 'staff', 'Can onboard and manage staff members'),
            ('reports.view', 'View Reports', 'analytics', 'Can view analytics dashboards and reports'),
        ]
        for code, name, module, desc in perms_data:
            perm, created = Permission.objects.get_or_create(
                code=code,
                defaults={'name': name, 'module': module, 'description': desc}
            )
            # Assign all permissions to SUPER_ADMIN & ADMIN
            RolePermission.objects.get_or_create(role=roles_dict['SUPER_ADMIN'], permission=perm)
            RolePermission.objects.get_or_create(role=roles_dict['ADMIN'], permission=perm)
            if module == 'courses':
                RolePermission.objects.get_or_create(role=roles_dict['INSTRUCTOR'], permission=perm)

        # 3. Create Super Admin
        admin_email = 'admin@lmsplatform.com'
        if not User.objects.filter(email=admin_email).exists():
            admin_user = User.objects.create_superuser(
                email=admin_email,
                username='superadmin',
                password='AdminPassword123!',
                first_name='Super',
                last_name='Admin',
                phone='+1234567890'
            )
            UserProfile.objects.create(
                user=admin_user,
                bio='Master System Administrator for the LMS Platform',
                country='United States',
                timezone='UTC'
            )
            UserRole.objects.create(
                user=admin_user,
                role=roles_dict['SUPER_ADMIN'],
                assigned_by=admin_user
            )
            self.stdout.write(self.style.SUCCESS(f"  [Created] SuperAdmin: {admin_email} (Pass: AdminPassword123!)"))
        else:
            admin_user = User.objects.get(email=admin_email)
            self.stdout.write(f"  [Exists] SuperAdmin: {admin_email}")

        # 4. Create Demo Organization
        org, _ = Organization.objects.get_or_create(
            slug='zenler-academy',
            defaults={
                'name': 'Zenler Global Academy',
                'email': 'academy@lmsplatform.com',
                'website': 'https://academy.lmsplatform.com',
                'status': 'active'
            }
        )
        OrganizationUser.objects.get_or_create(
            organization=org,
            user=admin_user,
            defaults={'designation': 'Executive Director', 'status': 'active'}
        )

        # 5. Create Demo Instructor
        instructor_email = 'instructor@lmsplatform.com'
        if not User.objects.filter(email=instructor_email).exists():
            instructor_user = User.objects.create_user(
                email=instructor_email,
                username='instructor1',
                password='InstructorPassword123!',
                first_name='Alex',
                last_name='Instructor',
                phone='+1234567891',
                is_staff=True,
                is_verified=True
            )
            UserProfile.objects.create(
                user=instructor_user,
                bio='Senior Software Engineer & Full-stack Instructor',
                country='United Kingdom',
                timezone='UTC'
            )
            InstructorProfile.objects.create(
                user=instructor_user,
                instructor_code='INST-001',
                specialization='Full-Stack Python & React Architecture',
                experience_years=8.5,
                hourly_rate=95.00,
                approval_status='approved'
            )
            UserRole.objects.create(
                user=instructor_user,
                role=roles_dict['INSTRUCTOR'],
                assigned_by=admin_user
            )
            self.stdout.write(self.style.SUCCESS(f"  [Created] Instructor: {instructor_email} (Pass: InstructorPassword123!)"))
        else:
            instructor_user = User.objects.get(email=instructor_email)

        # 6. Create Demo Student
        student_email = 'student@lmsplatform.com'
        if not User.objects.filter(email=student_email).exists():
            student_user = User.objects.create_user(
                email=student_email,
                username='student1',
                password='StudentPassword123!',
                first_name='Emma',
                last_name='Learner',
                phone='+1234567892',
                is_verified=True
            )
            UserProfile.objects.create(
                user=student_user,
                bio='Lifelong learner and aspiring cloud architect',
                country='Canada',
                timezone='UTC'
            )
            StudentProfile.objects.create(
                user=student_user,
                student_code='STU-1001',
                qualification='Bachelor of Science',
                occupation='Software Developer',
                learning_goal='Master enterprise scalable backend systems with Django and React',
                registration_source='direct',
                status='active'
            )
            UserRole.objects.create(
                user=student_user,
                role=roles_dict['STUDENT'],
                assigned_by=admin_user
            )
            self.stdout.write(self.style.SUCCESS(f"  [Created] Student: {student_email} (Pass: StudentPassword123!)"))

        # 6b. Create Demo Support Staff
        staff_email = 'staff@lmsplatform.com'
        if not User.objects.filter(email=staff_email).exists():
            staff_user = User.objects.create_user(
                email=staff_email,
                username='staff1',
                password='StaffPassword123!',
                first_name='Marcus',
                last_name='Coordinator',
                phone='+1234567893',
                is_staff=True,
                is_verified=True
            )
            UserProfile.objects.create(
                user=staff_user,
                bio='Academic operations coordinator and curriculum support specialist',
                country='United States',
                timezone='UTC'
            )
            StaffProfile.objects.create(
                user=staff_user,
                employee_code='STF-1001',
                department='Academic Operations',
                designation='Course Coordinator',
                status='active'
            )
            UserRole.objects.create(
                user=staff_user,
                role=roles_dict['SUPPORT_STAFF'],
                assigned_by=admin_user
            )
            self.stdout.write(self.style.SUCCESS(f"  [Created] Staff: {staff_email} (Pass: StaffPassword123!)"))

        # 7. Create Demo Course & Lessons
        cat, _ = CourseCategory.objects.get_or_create(
            slug='software-engineering',
            defaults={
                'name': 'Software Engineering & Architecture',
                'description': 'Modern web architecture, backend scalability, and cloud microservices.',
                'is_active': True
            }
        )
        course, _ = Course.objects.get_or_create(
            slug='mastering-fullstack-lms-django-react',
            defaults={
                'category': cat,
                'instructor': instructor_user,
                'title': 'Mastering Full-Stack LMS Architecture with Django & React',
                'subtitle': 'Build high-concurrency, multi-tenant learning platforms like Zenler and Teachable',
                'description': 'A comprehensive, end-to-end masterclass on architecting and shipping enterprise-grade LMS backends.',
                'course_level': 'intermediate',
                'language': 'English',
                'duration_minutes': 720,
                'price': 199.00,
                'discount_price': 149.00,
                'access_type': 'paid',
                'status': 'published',
                'approval_status': 'approved',
                'published_at': timezone.now()
            }
        )
        section1, _ = CourseSection.objects.get_or_create(
            course=course,
            title='Section 1: Architectural Foundations & Database Design',
            defaults={'sort_order': 1, 'is_published': True}
        )
        CourseLesson.objects.get_or_create(
            section=section1,
            title='Lesson 1: 66-Table Schema Architecture & Normalization',
            defaults={
                'lesson_type': 'video',
                'duration_seconds': 1800,
                'sort_order': 1,
                'is_preview': True,
                'is_published': True
            }
        )
        CourseLesson.objects.get_or_create(
            section=section1,
            title='Lesson 2: Multi-Tenant RBAC & Permission Boundaries',
            defaults={
                'lesson_type': 'video',
                'duration_seconds': 2400,
                'sort_order': 2,
                'is_preview': False,
                'is_published': True
            }
        )

        self.stdout.write(self.style.SUCCESS("Database seeding completed successfully!"))
