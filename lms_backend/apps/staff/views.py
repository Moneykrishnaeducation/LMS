import datetime
from django.utils import timezone
from dateutil.relativedelta import relativedelta
from rest_framework import viewsets, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Sum, Avg, Count, Q
from django.contrib.auth import get_user_model

from .models import StaffProfile
from .serializers import StaffProfileSerializer
from apps.courses.models import Course
from apps.courses.serializers import CourseSerializer
from apps.enrollments.models import Enrollment
from apps.payments.models import Order
from apps.organizations.models import Organization, OrganizationUser
from apps.students.models import StudentProfile
from apps.live_classes.models import LiveClass
from apps.live_classes.serializers import LiveClassSerializer
from apps.roles_permissions.permissions import AdminOrStaffReadOnly, IsStaffPanelUser

User = get_user_model()


class StaffDashboardView(APIView):
    """
    Unified Single API Endpoint for Staff / Instructor Dashboard.
    GET /api/v1/staff/dashboard/?period=12m
    100% dynamically computed from database records - ZERO hardcoded data.
    """
    permission_classes = [IsStaffPanelUser]

    def get(self, request):
        period = request.query_params.get('period', '12m')
        num_months = 6 if period == '6m' else 12
        now = timezone.now()

        # 1. Course Portfolio
        courses_qs = Course.objects.all().select_related('category', 'instructor').prefetch_related('sections__lessons')
        courses_data = CourseSerializer(courses_qs, many=True, context={'request': request}).data

        # 2. Aggregated KPIs (Computed dynamically)
        total_courses = len(courses_data)
        total_students = sum((c.get('students_count') or 0) for c in courses_data)
        
        # Calculate gross revenue dynamically across courses or settled orders
        orders_total = Order.objects.filter(status__in=['completed', 'succeeded', 'paid']).aggregate(Sum('total_amount'))['total_amount__sum']
        if orders_total and float(orders_total) > 0:
            total_revenue = round(float(orders_total), 2)
        else:
            total_revenue = round(sum(
                ((c.get('students_count') or 0) * float(c.get('discount_price') or c.get('price') or 0.0))
                for c in courses_data
            ), 2)

        total_reviews = sum((c.get('reviews_count') or 0) for c in courses_data)
        
        # Rating calculation
        rated_courses = [c for c in courses_data if c.get('rating') and float(c.get('rating') or 0) > 0]
        if rated_courses:
            total_weighted = sum(float(c.get('rating') or 0) * max(c.get('reviews_count') or 1, 1) for c in rated_courses)
            total_weights = sum(max(c.get('reviews_count') or 1, 1) for c in rated_courses)
            avg_rating = round(total_weighted / total_weights, 1) if total_weights > 0 else 0.0
        else:
            avg_rating = 0.0

        total_modules = sum(len(c.get('sections') or []) for c in courses_data)

        # 3. Monthly Course Telemetry (Computed strictly from DB records)
        monthly_data = []
        total_enrollments_sum = 0
        total_revenue_sum = 0.0

        for i in range(num_months - 1, -1, -1):
            m_date = now - relativedelta(months=i)
            start_of_month = datetime.datetime(m_date.year, m_date.month, 1, 0, 0, 0, tzinfo=now.tzinfo)
            next_m = start_of_month + relativedelta(months=1)
            end_of_month = next_m - datetime.timedelta(microseconds=1)

            # Query Enrollments in this exact month
            enr_qs = Enrollment.objects.filter(
                enrolled_at__gte=start_of_month,
                enrolled_at__lte=end_of_month
            )
            enr_count = enr_qs.count()
            active_learners = enr_qs.values('student').distinct().count()

            # Dynamic progress / completion calculation
            avg_progress = enr_qs.aggregate(Avg('progress_percentage'))['progress_percentage__avg']
            completion_rate = round(float(avg_progress), 1) if avg_progress is not None else 0.0

            # Top course in this exact month
            top_course_row = enr_qs.values('course__title').annotate(total=Count('id')).order_by('-total').first()
            top_course_title = top_course_row['course__title'] if top_course_row else ''

            # Query Orders in this month
            order_qs = Order.objects.filter(
                created_at__gte=start_of_month,
                created_at__lte=end_of_month,
                status__in=['completed', 'succeeded', 'paid']
            )
            order_rev = order_qs.aggregate(Sum('total_amount'))['total_amount__sum']

            if order_rev and float(order_rev) > 0:
                month_rev = round(float(order_rev), 2)
            elif enr_count > 0:
                # Compute from enrolled course prices
                calculated_rev = 0.0
                for enr in enr_qs.select_related('course'):
                    if enr.course:
                        p = enr.course.discount_price if enr.course.discount_price is not None else enr.course.price
                        calculated_rev += float(p or 0.0)
                month_rev = round(calculated_rev, 2)
            else:
                month_rev = 0.0

            total_enrollments_sum += enr_count
            total_revenue_sum += month_rev

            monthly_data.append({
                'month': start_of_month.strftime('%B'),
                'shortMonth': start_of_month.strftime('%b'),
                'year': start_of_month.year,
                'enrollments': enr_count,
                'revenue': month_rev,
                'completionRate': completion_rate,
                'activeLearners': active_learners,
                'growth': 0.0,
                'topCourse': top_course_title
            })

        # Calculate MoM growth rates dynamically
        for idx in range(len(monthly_data)):
            if idx > 0:
                prev_enr = monthly_data[idx - 1]['enrollments']
                curr_enr = monthly_data[idx]['enrollments']
                if prev_enr > 0:
                    growth = round(((curr_enr - prev_enr) / prev_enr) * 100, 1)
                elif curr_enr > 0:
                    growth = 100.0
                else:
                    growth = 0.0
                monthly_data[idx]['growth'] = growth

        # Peak Month Calculation
        peak_item = max(monthly_data, key=lambda x: x['enrollments']) if monthly_data else None
        peak_month_name = peak_item['month'] if (peak_item and peak_item['enrollments'] > 0) else (monthly_data[-1]['month'] if monthly_data else '')

        avg_enrollments = round(total_enrollments_sum / num_months, 1) if num_months > 0 else 0.0
        avg_monthly_rev = round(total_revenue_sum / num_months, 2) if num_months > 0 else 0.0
        all_comp = [m['completionRate'] for m in monthly_data if m['completionRate'] > 0]
        avg_comp = round(sum(all_comp) / len(all_comp), 1) if all_comp else 0.0

        # Dynamic Growth Rate & Forecast (Computed, never hardcoded!)
        current_growth = monthly_data[-1]['growth'] if monthly_data else 0.0
        recent_growths = [m['growth'] for m in monthly_data[-3:] if m['growth'] != 0.0]
        forecast_growth = round(sum(recent_growths) / len(recent_growths), 1) if recent_growths else current_growth

        # 4. Clients Roster (Computed strictly from DB records)
        users_qs = User.objects.filter(
            Q(enrollments__isnull=False) | Q(student_profile__isnull=False)
        ).distinct()

        clients = []
        for u in users_qs:
            name = f"{u.first_name} {u.last_name}".strip()
            if not name:
                name = u.username or u.email.split('@')[0].capitalize()

            org_member = OrganizationUser.objects.filter(user=u).select_related('organization').first()
            if org_member and org_member.organization:
                org_name = org_member.organization.name
                client_type = 'Enterprise'
            else:
                org_name = 'Individual Client'
                client_type = 'Individual'

            enrolled_courses = list(u.enrollments.values_list('course__title', flat=True))
            courses_count = len(enrolled_courses)

            avg_p = u.enrollments.aggregate(Avg('progress_percentage'))['progress_percentage__avg']
            progress = round(float(avg_p), 1) if avg_p is not None else 0.0

            if progress >= 80:
                client_status = 'completed'
            elif progress < 30:
                client_status = 'needs_attention'
            else:
                client_status = 'on_track'

            last_active = u.last_login.strftime('%b %d, %Y') if u.last_login else 'Active'

            clients.append({
                'id': u.id,
                'name': name,
                'email': u.email,
                'avatar': u.profile_image or '',
                'organization': org_name,
                'clientType': client_type,
                'enrolledCourses': enrolled_courses,
                'progress': progress,
                'lastActive': last_active,
                'status': client_status,
                'coursesCount': courses_count,
                'phone': u.phone or ''
            })

        total_clients = len(clients)
        enterprise_count = sum(1 for c in clients if c['clientType'] == 'Enterprise')
        client_avg_progress = round(sum(c['progress'] for c in clients) / total_clients, 1) if total_clients > 0 else 0.0

        # 5. Live Classes
        live_classes_qs = LiveClass.objects.all().order_by('scheduled_start')[:10]
        live_classes_data = LiveClassSerializer(live_classes_qs, many=True, context={'request': request}).data

        return Response({
            'kpis': {
                'totalRevenue': total_revenue,
                'totalStudents': total_students,
                'totalCourses': total_courses,
                'totalModules': total_modules,
                'avgRating': str(avg_rating),
                'totalReviews': total_reviews,
                'growthRate': current_growth,
            },
            'monthly_analytics': {
                'period': period,
                'monthly_data': monthly_data,
                'summary': {
                    'total_enrollments': total_enrollments_sum,
                    'total_revenue': total_revenue_sum,
                    'avg_completion_rate': avg_comp,
                    'peak_month': peak_month_name,
                    'avg_monthly_enrollments': avg_enrollments,
                    'avg_monthly_revenue': avg_monthly_rev,
                    'forecast_growth': forecast_growth
                }
            },
            'clients': clients,
            'client_stats': {
                'total': total_clients,
                'enterpriseCount': enterprise_count,
                'avgProgress': client_avg_progress,
                'highPerformers': sum(1 for c in clients if c['progress'] >= 70)
            },
            'courses': courses_data,
            'live_classes': live_classes_data,
        })


class StaffProfileViewSet(viewsets.ModelViewSet):
    queryset = StaffProfile.objects.all()
    serializer_class = StaffProfileSerializer
    permission_classes = [AdminOrStaffReadOnly]


class StaffMonthlyAnalyticsView(APIView):
    """
    API endpoint returning month-by-month course analytics.
    """
    permission_classes = [IsStaffPanelUser]

    def get(self, request):
        dashboard_view = StaffDashboardView()
        res = dashboard_view.get(request)
        return Response(res.data.get('monthly_analytics', {}))


class StaffClientsView(APIView):
    """
    API endpoint returning client accounts and enrolled learners.
    """
    permission_classes = [IsStaffPanelUser]

    def get(self, request):
        dashboard_view = StaffDashboardView()
        res = dashboard_view.get(request)
        return Response({
            'clients': res.data.get('clients', []),
            'stats': res.data.get('client_stats', {})
        })
