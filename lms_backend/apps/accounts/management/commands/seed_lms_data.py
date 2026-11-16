from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta

from apps.accounts.models import User, UserProfile
from apps.roles_permissions.models import Role, Permission, RolePermission, UserRole
from apps.organizations.models import Organization, OrganizationUser
from apps.students.models import StudentProfile
from apps.instructors.models import InstructorProfile
from apps.staff.models import StaffProfile
from apps.courses.models import CourseCategory, Course
from apps.lessons.models import CourseSection, CourseLesson
from apps.enrollments.models import Enrollment
from apps.quizzes.models import Quiz, QuizQuestion, QuizOption
from apps.assignments.models import Assignment, AssignmentSubmission
from apps.live_classes.models import LiveClass
from apps.certificates.models import CertificateTemplate, Certificate
from apps.coupons.models import Coupon
from apps.memberships.models import MembershipPlan
from apps.subscriptions.models import Subscription, SubscriptionInvoice
from apps.payments.models import Order, OrderItem, Transaction
from apps.community.models import CommunityGroup, CommunityPost, CommunityComment
from apps.notifications.models import Notification
from apps.cms.models import WebsitePage
from apps.audit_logs.models import AuditLog
from apps.reviews.models import CourseReview
from apps.email_marketing.models import EmailCampaign


class Command(BaseCommand):
    help = 'Seeds initial LMS data (Roles, Users, Courses, Quizzes, Assignments, Live Classes, Subscriptions, etc.)'

    def handle(self, *args, **options):
        self.stdout.write("Starting comprehensive LMS database seeding...")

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
            RolePermission.objects.get_or_create(role=roles_dict['SUPER_ADMIN'], permission=perm)
            RolePermission.objects.get_or_create(role=roles_dict['ADMIN'], permission=perm)
            if module == 'courses':
                RolePermission.objects.get_or_create(role=roles_dict['INSTRUCTOR'], permission=perm)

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

        # 5. Demo Instructor
        instructor_email = 'instructor@lmsplatform.com'
        if not User.objects.filter(email=instructor_email).exists():
            instructor_user = User.objects.create_user(
                email=instructor_email,
                username='instructor1',
                password='InstructorPassword123!',
                first_name='Sarah',
                last_name='Jenkins',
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
            self.stdout.write(self.style.SUCCESS(f"  [Created] Instructor: {instructor_email}"))
        else:
            instructor_user = User.objects.get(email=instructor_email)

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
                    'instructor': instructor_user,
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
            course_objs.append(course)

            # Sections and Lessons
            section1, _ = CourseSection.objects.get_or_create(
                course=course,
                title='Section 1: Architecture Foundations',
                defaults={'sort_order': 1, 'is_published': True}
            )
            lesson1, _ = CourseLesson.objects.get_or_create(
                section=section1,
                title='Lesson 1: Deep Dive & Setup',
                defaults={'lesson_type': 'video', 'duration_seconds': 1800, 'sort_order': 1, 'is_preview': True, 'is_published': True}
            )
            lesson2, _ = CourseLesson.objects.get_or_create(
                section=section1,
                title='Lesson 2: Core Engineering Patterns',
                defaults={'lesson_type': 'video', 'duration_seconds': 2400, 'sort_order': 2, 'is_preview': False, 'is_published': True}
            )

            # Quizzes
            quiz, _ = Quiz.objects.get_or_create(
                course=course,
                title=f'Assessment: {course.title}',
                defaults={
                    'lesson': lesson1,
                    'description': f'Comprehensive assessment evaluating {course.title} principles and core skills.',
                    'total_marks': 100.0,
                    'pass_percentage': 80.0,
                    'duration_minutes': 30
                }
            )
            # Course-specific questions map
            course_quiz_templates = {
                'Applied Generative AI': (
                    'What is the primary objective of Retrieval-Augmented Generation (RAG) in LLM applications?',
                    'To ground generative responses in verified external domain knowledge and reduce hallucinations',
                    'To train base foundation models completely from scratch',
                    'RAG retrieves relevant domain documents from an external vector index to augment prompt context.'
                ),
                'Modern Cloud Architecture': (
                    'What is the core distinction between a Docker image and a Docker container?',
                    'An image is an immutable build template, while a container is a running, stateful instance of that image',
                    'A container is compiled C++ source code, while an image is hardware RAM',
                    'A Docker image is a read-only layered blueprint, whereas a container executes isolated processes.'
                ),
                'Enterprise UI/UX': (
                    'What is the primary purpose of Design Tokens in modern enterprise design systems?',
                    'To serve as platform-agnostic single sources of truth for visual attributes like color, typography, and spacing',
                    'To replace JavaScript frameworks with pure CSS stylesheets',
                    'Design tokens store visual attributes as raw values that compile across web, iOS, and Android platforms.'
                ),
            }

            matched_template = None
            for key, val in course_quiz_templates.items():
                if key.lower() in course.title.lower():
                    matched_template = val
                    break

            if matched_template:
                q_text, correct_opt, wrong_opt, expl = matched_template
            else:
                q_text = 'What is the primary architectural benefit of separating API endpoints into modular Django apps?'
                correct_opt = 'High domain cohesion and loose cross-app coupling'
                wrong_opt = 'Eliminates the requirement for database migrations entirely'
                expl = 'Modularity decouples business domains, eases microservice migration, and promotes maintainability.'

            q1, _ = QuizQuestion.objects.get_or_create(
                quiz=quiz,
                question_text=q_text,
                defaults={
                    'question_type': 'single_choice',
                    'marks': 100.0,
                    'explanation': expl,
                    'sort_order': 1
                }
            )
            QuizOption.objects.get_or_create(
                question=q1,
                option_text=correct_opt,
                defaults={'is_correct': True, 'sort_order': 1}
            )
            QuizOption.objects.get_or_create(
                question=q1,
                option_text=wrong_opt,
                defaults={'is_correct': False, 'sort_order': 2}
            )

            # Live Classes
            LiveClass.objects.get_or_create(
                course=course,
                title=f'Interactive Office Hours: {course.title[:35]}',
                defaults={
                    'instructor': instructor_user,
                    'description': 'Live code walkthrough, architecture review, and live Q&A with instructor.',
                    'meeting_provider': 'zoom',
                    'meeting_url': 'https://zoom.us/j/98765432101',
                    'scheduled_start': timezone.now() + timedelta(days=2),
                    'scheduled_end': timezone.now() + timedelta(days=2, hours=1, minutes=30),
                    'status': 'scheduled'
                }
            )

            # Reviews
            CourseReview.objects.get_or_create(
                course=course,
                student=student_user,
                defaults={
                    'rating': 5,
                    'review_title': 'Exceptional content and enterprise-grade delivery!',
                    'review_text': 'The depth of real-world architectural design patterns in this course is unmatched.',
                    'is_approved': True
                }
            )

        # 9. Certificates
        cert_template, _ = CertificateTemplate.objects.get_or_create(
            name='Standard Enterprise Certificate Template',
            defaults={
                'template_file': 'templates/cert_default.html',
                'design_config': {'font': 'Inter', 'accent': '#4F46E5'},
                'is_active': True
            }
        )

        # 10. Coupons
        coupons_data = [
            ('LAUNCH2026', 'percentage', 20.00, 1000),
            ('EARLYBIRD50', 'fixed', 50.00, 200),
            ('VIPSTUDENT15', 'percentage', 15.00, 500),
        ]
        for code, dtype, val, limit in coupons_data:
            Coupon.objects.get_or_create(
                code=code,
                defaults={
                    'description': f'Special discount code {code}',
                    'discount_type': dtype,
                    'discount_value': val,
                    'minimum_order_amount': 50.00,
                    'usage_limit': limit,
                    'is_active': True,
                    'valid_from': timezone.now() - timedelta(days=1),
                    'valid_until': timezone.now() + timedelta(days=60)
                }
            )

        # 11. Membership Plans
        membership_plans_data = [
            ('Starter Monthly Access', 29.00, 'month', 1),
            ('Pro Enterprise Annual', 299.00, 'year', 1),
            ('All-Access Lifetime Pass', 799.00, 'year', 10),
        ]
        mem_objs = []
        for name, price, interval, count in membership_plans_data:
            plan, _ = MembershipPlan.objects.get_or_create(
                name=name,
                defaults={
                    'description': f'{name} with full access to curriculum & community.',
                    'price': price,
                    'billing_interval': interval,
                    'billing_interval_count': count,
                    'is_active': True
                }
            )
            mem_objs.append(plan)

        # 12. Student Subscription
        sub, _ = Subscription.objects.get_or_create(
            user=student_user,
            membership_plan=mem_objs[0],
            defaults={
                'gateway_subscription_id': 'sub_live_94821a8c9b',
                'next_billing_date': timezone.now() + timedelta(days=15),
                'status': 'active'
            }
        )
        SubscriptionInvoice.objects.get_or_create(
            subscription=sub,
            invoice_number='INV-2026-0001',
            defaults={
                'amount': 29.00,
                'tax_amount': 0.00,
                'total_amount': 29.00,
                'due_date': timezone.now() + timedelta(days=15),
                'paid_at': timezone.now() - timedelta(days=15),
                'status': 'paid'
            }
        )

        # 13. Orders & Transactions
        order, _ = Order.objects.get_or_create(
            order_number='ORD-2026-9021',
            defaults={
                'user': student_user,
                'subtotal': 199.00,
                'discount_amount': 50.00,
                'tax_amount': 0.00,
                'total_amount': 149.00,
                'currency': 'USD',
                'status': 'completed'
            }
        )
        OrderItem.objects.get_or_create(
            order=order,
            course=course_objs[0],
            defaults={
                'item_type': 'course',
                'item_name': course_objs[0].title,
                'quantity': 1,
                'unit_price': 149.00,
                'total_price': 149.00
            }
        )
        Transaction.objects.get_or_create(
            order=order,
            gateway_transaction_id='ch_3NkdL98102381',
            defaults={
                'user': student_user,
                'gateway': 'stripe',
                'payment_method': 'card',
                'amount': 149.00,
                'currency': 'USD',
                'status': 'successful'
            }
        )

        # 14. Community
        comm_group, _ = CommunityGroup.objects.get_or_create(
            name='Global Full-Stack & AI Architects Hub',
            defaults={
                'description': 'Peer discussions, architecture reviews, and engineering collaboration.',
                'privacy': 'public',
                'created_by': admin_user
            }
        )
        comm_post, _ = CommunityPost.objects.get_or_create(
            group=comm_group,
            title='Production Deployment: Best practices for PostgreSQL connection pooling in Django',
            defaults={
                'user': instructor_user,
                'content': 'When deploying high-concurrency DRF backends, tuning PgBouncer or Django 5.1 connection pooling prevents connection pool exhaustion.',
                'status': 'published'
            }
        )
        CommunityComment.objects.get_or_create(
            post=comm_post,
            user=student_user,
            defaults={
                'comment': 'Setting CONN_MAX_AGE to 60 helped dramatically on our AWS RDS instance. Great advice!'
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
            (admin_user, 'USER_ROLE_ASSIGNED', 'roles_permissions', 'User', str(instructor_user.id)),
            (admin_user, 'COURSE_PUBLISHED', 'courses', 'Course', str(course_objs[0].id)),
            (instructor_user, 'ASSIGNMENT_GRADED', 'assignments', 'AssignmentSubmission', '1'),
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
