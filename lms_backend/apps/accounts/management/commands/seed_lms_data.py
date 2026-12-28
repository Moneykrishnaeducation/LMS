from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta

from apps.accounts.models import User, UserProfile
from apps.roles_permissions.models import Role, Permission, RolePermission, UserRole
from apps.organizations.models import Organization, OrganizationUser
from apps.students.models import StudentProfile
from apps.staff.models import StaffProfile
from apps.staff.models import CourseCategory, Course
from apps.students.models import Enrollment
from apps.staff.models import Quiz
from apps.staff.models import Assignment, AssignmentSubmission
from apps.staff.models import LiveClass
from apps.staff.models import Certificate
from apps.students.models import CommunityPost
from apps.students.models import Notification
from apps.admin.models import WebsitePage
from apps.admin.models import AuditLog
from apps.admin.models import EmailCampaign


class Command(BaseCommand):
    help = 'Seeds initial LMS data (Roles, Users, Courses, Quizzes, Assignments, Live Classes, Subscriptions, etc.)'

    def handle(self, *args, **options):
        self.stdout.write("Starting comprehensive LMS database seeding...")

        # 1. Create Roles
        roles_data = [
            ('SUPER_ADMIN', 'Super Administrator', 'Full platform access and management'),
            ('ADMIN', 'Administrator', 'Administrative management and reporting'),
            ('MANAGER', 'Academy Manager', 'Course and student management'),
            ('STAFF', 'Staff', 'Course creation, teaching, grading, and learner support'),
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

        # Consolidate legacy Instructor role assignments into the single Staff role.
        legacy_instructor_role = Role.objects.filter(code__iexact='INSTRUCTOR').first()
        if legacy_instructor_role:
            staff_role = roles_dict['STAFF']

            for role_permission in RolePermission.objects.filter(
                role=legacy_instructor_role
            ).select_related('permission'):
                RolePermission.objects.get_or_create(
                    role=staff_role,
                    permission=role_permission.permission,
                )

            legacy_assignments = list(
                UserRole.objects.filter(role=legacy_instructor_role).select_related('user', 'assigned_by')
            )
            for legacy_assignment in legacy_assignments:
                UserRole.objects.get_or_create(
                    user=legacy_assignment.user,
                    role=staff_role,
                    defaults={
                        'assigned_by': legacy_assignment.assigned_by,
                        'expires_at': legacy_assignment.expires_at,
                    },
                )
                StaffProfile.objects.get_or_create(
                    user=legacy_assignment.user,
                    defaults={
                        'employee_code': f'STF-{legacy_assignment.user.pk:04d}',
                        'department': 'Academic Operations',
                        'designation': 'Teaching Staff',
                        'status': 'active',
                    },
                )

            legacy_instructor_role.delete()
            self.stdout.write(self.style.SUCCESS(
                '  [Migrated] Legacy Instructor role assignments and permissions to Staff'
            ))

        # 2. Create Permissions
        perms_data = [
            ('course.view', 'View Courses', 'courses', 'Can view course catalog and details'),
            ('course.create', 'Create Course', 'courses', 'Can create new courses'),
            ('course.update', 'Update Course', 'courses', 'Can update existing courses'),
            ('course.delete', 'Delete Course', 'courses', 'Can delete courses'),
            ('course.publish', 'Publish Course', 'courses', 'Can publish or archive courses'),
            ('quizzes.read', 'View Quizzes', 'quizzes', 'Can view quizzes for assigned courses'),
            ('quizzes.manage', 'Manage Quizzes', 'quizzes', 'Can create, update, and manage quizzes for assigned courses'),
            ('assignments.read', 'View Assignments', 'assignments', 'Can view assignments for assigned courses'),
            ('assignments.manage', 'Manage Assignments', 'assignments', 'Can create and update assignments for assigned courses'),
            ('assignments.grade', 'Grade Assignments', 'assignments', 'Can grade submissions for assigned courses'),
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
            RolePermission.objects.get_or_create(role=roles_dict['SUPER_ADMIN'], permission=perm)
            RolePermission.objects.get_or_create(role=roles_dict['ADMIN'], permission=perm)
            if module in {'courses', 'quizzes', 'assignments'}:
                RolePermission.objects.get_or_create(role=roles_dict['STAFF'], permission=perm)

        # 3. Super Admin User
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
            self.stdout.write(self.style.SUCCESS(f"  [Created] SuperAdmin: {admin_email}"))
        else:
            admin_user = User.objects.get(email=admin_email)

        # 4. Organization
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

        # 5. Demo Staff
        staff_email = 'staff@lmsplatform.com'
        if not User.objects.filter(email=staff_email).exists():
            staff_user = User.objects.create_user(
                email=staff_email,
                username='staff1',
                password='StaffPassword123!',
                first_name='Sarah',
                last_name='Jenkins',
                phone='+1234567891',
                is_staff=True,
                is_verified=True
            )
            UserProfile.objects.create(
                user=staff_user,
                headline='Full-Stack Python & React Architecture',
                bio='Senior Software Engineer & Teaching Staff',
                country='United Kingdom',
                timezone='UTC'
            )
            UserRole.objects.create(
                user=staff_user,
                role=roles_dict['STAFF'],
                assigned_by=admin_user
            )
            self.stdout.write(self.style.SUCCESS(f"  [Created] Staff: {staff_email}"))
            StaffProfile.objects.get_or_create(user=staff_user, defaults={'employee_code': f'STF-{staff_user.pk:04d}', 'department': 'Academic Operations', 'designation': 'Teaching Staff'})
        else:
            staff_user = User.objects.get(email=staff_email)

        # 6. Demo Student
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
            self.stdout.write(self.style.SUCCESS(f"  [Created] Student: {student_email}"))
        else:
            student_user = User.objects.get(email=student_email)

        # 6b. Demo Staff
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
            self.stdout.write(self.style.SUCCESS(f"  [Created] Staff: {staff_email}"))
        else:
            staff_user = User.objects.get(email=staff_email)

        # 7. Categories
        categories_data = [
            ('software-engineering', 'Software Engineering & Architecture', 'Modern web architecture, backend scalability, and cloud microservices.'),
            ('cloud-devops', 'Cloud Computing & DevOps', 'Infrastructure as code, Docker, Kubernetes, CI/CD, and AWS cloud engineering.'),
            ('artificial-intelligence', 'Artificial Intelligence & Machine Learning', 'Large language models, generative AI, RAG pipelines, and vector embeddings.'),
            ('ui-ux-design', 'UI/UX & Product Design', 'Enterprise design systems, Figma tokens, typography, and accessible UX patterns.'),
            ('cybersecurity', 'Cybersecurity & Application Security', 'AppSec, zero-trust architecture, penetration testing, and compliance.'),
        ]
        cat_objs = {}
        for slug, name, desc in categories_data:
            c_obj, _ = CourseCategory.objects.get_or_create(
                slug=slug,
                defaults={'name': name, 'description': desc, 'is_active': True}
            )
            cat_objs[slug] = c_obj

        # 8. Courses
        courses_data = [
            {
                'slug': 'mastering-fullstack-lms-django-react',
                'category': cat_objs['software-engineering'],
                'title': 'Mastering Full-Stack LMS Architecture with Django & React',
                'subtitle': 'Build high-concurrency, multi-tenant learning platforms like Zenler and Teachable',
                'description': 'A comprehensive, end-to-end masterclass on architecting and shipping enterprise-grade LMS backends.',
                'course_level': 'intermediate',
                'price': 199.00,
                'discount_price': 149.00,
            },
            {
                'slug': 'applied-generative-ai-rag-vector-db',
                'category': cat_objs['artificial-intelligence'],
                'title': 'Applied Generative AI, RAG & Vector Databases Masterclass',
                'subtitle': 'Production-ready LLM pipelines with LangChain, LlamaIndex, and pgvector',
                'description': 'Master Retrieval-Augmented Generation, chunking heuristics, semantic caching, and local embedding models.',
                'course_level': 'advanced',
                'price': 179.00,
                'discount_price': 129.00,
            },
            {
                'slug': 'modern-cloud-architecture-docker-k8s',
                'category': cat_objs['cloud-devops'],
                'title': 'Modern Cloud Architecture with Docker, Kubernetes & AWS',
                'subtitle': 'Production orchestration, ingress routing, GitOps workflows with ArgoCD',
                'description': 'Deploy resilient containerized workloads to cloud clusters with zero-downtime rolling upgrades.',
                'course_level': 'intermediate',
                'price': 159.00,
                'discount_price': 119.00,
            },
            {
                'slug': 'enterprise-ui-ux-design-systems',
                'category': cat_objs['ui-ux-design'],
                'title': 'Enterprise UI/UX Design Systems & Figma Tokens',
                'subtitle': 'Build scalable design systems for multi-brand design engineering teams',
                'description': 'Master component variants, auto layout 5.0, dark mode tokens, and WCAG 2.2 AA accessibility.',
                'course_level': 'beginner',
                'price': 129.00,
                'discount_price': 89.00,
            }
        ]

        course_objs = []
        for cdata in courses_data:
            course, _ = Course.objects.get_or_create(
                slug=cdata['slug'],
                defaults={
                    'category': cdata['category'],
                    'instructor': staff_user,
                    'title': cdata['title'],
                    'subtitle': cdata['subtitle'],
                    'description': cdata['description'],
                    'course_level': cdata['course_level'],
                    'language': 'English',
                    'duration_minutes': 720,
                    'price': cdata['price'],
                    'discount_price': cdata['discount_price'],
                    'access_type': 'paid',
                    'status': 'published',
                    'approval_status': 'approved',
                    'published_at': timezone.now()
                }
            )
            if not course.sections:
                course.sections = [{
                    'id': course.id * 10 + 1,
                    'course_id': course.id,
                    'title': 'Section 1: Architecture Foundations',
                    'description': '',
                    'sort_order': 1,
                    'is_published': True,
                    'lessons': [
                        {
                            'id': course.id * 100 + 1,
                            'section_id': course.id * 10 + 1,
                            'title': 'Lesson 1: Deep Dive & Setup',
                            'lesson_type': 'video',
                            'duration_seconds': 1800,
                            'sort_order': 1,
                            'is_preview': True,
                            'is_published': True,
                            'resources': [],
                        },
                        {
                            'id': course.id * 100 + 2,
                            'section_id': course.id * 10 + 1,
                            'title': 'Lesson 2: Core Engineering Patterns',
                            'lesson_type': 'video',
                            'duration_seconds': 2400,
                            'sort_order': 2,
                            'is_preview': False,
                            'is_published': True,
                            'resources': [],
                        },
                    ],
                }]
                course.save(update_fields=['sections'])
            course_objs.append(course)

        # 10. Community
        comm_post, _ = CommunityPost.objects.get_or_create(
            title='Production Deployment: Best practices for PostgreSQL connection pooling in Django',
            defaults={
                'group_name': 'Global Full-Stack & AI Architects Hub',
                'group_description': 'Peer discussions, architecture reviews, and engineering collaboration.',
                'group_privacy': 'public',
                'user': staff_user,
                'content': 'When deploying high-concurrency DRF backends, tuning PgBouncer or Django 5.1 connection pooling prevents connection pool exhaustion.',
                'status': 'published',
                'comments': [{
                    'id': 1,
                    'user': student_user.id,
                    'comment': 'Setting CONN_MAX_AGE to 60 helped dramatically on our AWS RDS instance. Great advice!',
                    'created_at': timezone.now().isoformat(),
                }],
            }
        )

        # 15. Notifications
        notif_samples = [
            ('Assignment Evaluated', 'Your capstone project submission has been graded with 95/100 points!', 'assignment'),
            ('Upcoming Live Masterclass', 'Office hours begin in 2 days. Make sure your local setup is verified.', 'live_class'),
            ('Welcome to Zenler Academy', 'Welcome to the platform! Explore your learning catalog to begin.', 'system'),
        ]
        for title, msg, ntype in notif_samples:
            Notification.objects.get_or_create(
                user=student_user,
                title=title,
                defaults={'message': msg, 'notification_type': ntype, 'is_read': False}
            )

        # 16. CMS Pages
        cms_pages_data = [
            ('About Zenler Academy', 'about-us', 'Zenler Academy is an enterprise learning management system built for high-scale organizations.'),
            ('Terms of Service', 'terms-of-service', 'Standard enterprise terms governing curriculum licensing, student access, and certifications.'),
            ('Privacy Policy', 'privacy-policy', 'Comprehensive GDPR and CCPA compliant data handling and retention policy.'),
            ('Security & SLA', 'security-sla', 'SOC2 Type II aligned architecture, 99.9% uptime SLA, and end-to-end TLS encryption standards.')
        ]
        for title, slug, summary in cms_pages_data:
            WebsitePage.objects.get_or_create(
                slug=slug,
                defaults={
                    'title': title,
                    'page_content': {'body': summary, 'author': 'Enterprise Compliance Team'},
                    'meta_title': title,
                    'meta_description': summary,
                    'status': 'published'
                }
            )

        # 17. Audit Logs
        audit_samples = [
            (admin_user, 'USER_ROLE_ASSIGNED', 'roles_permissions', 'User', str(staff_user.id)),
            (admin_user, 'COURSE_PUBLISHED', 'courses', 'Course', str(course_objs[0].id)),
            (staff_user, 'ASSIGNMENT_GRADED', 'assignments', 'AssignmentSubmission', '1'),
            (admin_user, 'SYSTEM_CONFIG_UPDATED', 'settings', 'Config', 'global_stripe_settings')
        ]
        for user_ref, act, mod, otype, oid in audit_samples:
            AuditLog.objects.get_or_create(
                user=user_ref,
                action=act,
                module=mod,
                object_type=otype,
                object_id=oid,
                defaults={
                    'ip_address': '127.0.0.1',
                    'old_values': {},
                    'new_values': {'status': 'success', 'timestamp': str(timezone.now())}
                }
            )

        # 18. Email Marketing Campaigns
        campaigns_data = [
            ('Q1 Platform Architecture Launch', 'Announcing 2026 Advanced Bootcamps', 'Explore our brand-new microservices and AI architecture catalog.'),
            ('Masterclass Reminder', 'Live Class with Dr. Sarah Jenkins this weekend', 'Reserve your live seat for the interactive debugging masterclass.'),
        ]
        for cname, subj, body in campaigns_data:
            EmailCampaign.objects.get_or_create(
                campaign_name=cname,
                defaults={
                    'subject': subj,
                    'email_content': body,
                    'audience_type': 'all_students',
                    'status': 'sent',
                    'sent_at': timezone.now() - timedelta(days=2),
                    'created_by': admin_user
                }
            )

        self.stdout.write(self.style.SUCCESS("Comprehensive LMS database seeding completed successfully!"))
