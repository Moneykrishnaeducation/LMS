import math
from datetime import datetime, timedelta
from dateutil.relativedelta import relativedelta
from django.utils import timezone
from django.db.models import Count, Sum, Avg, Q
from django.contrib.auth import get_user_model

from rest_framework import viewsets, permissions
from rest_framework.views import APIView
from rest_framework.response import Response

from .models import UserActivityLog, DailyAnalytics
from .serializers import UserActivityLogSerializer, DailyAnalyticsSerializer
from apps.courses.models import Course
from apps.enrollments.models import Enrollment
from apps.payments.models import Order, OrderItem
from apps.instructors.models import InstructorProfile
from apps.staff.models import StaffProfile
from apps.roles_permissions.mixins import RoleQuerySetMixin
from apps.roles_permissions.permissions import IsAdmin, IsStaffOrAdmin

User = get_user_model()


def format_time_ago(dt):
    if not dt:
        return 'Recently'
    now = timezone.now()
    diff = now - dt
    seconds = int(diff.total_seconds())
    if seconds < 60:
        return f"{max(1, seconds)} sec ago"
    minutes = seconds // 60
    if minutes < 60:
        return f"{minutes} min ago"
    hours = minutes // 60
    if hours < 24:
        return f"{hours} hr{'s' if hours > 1 else ''} ago"
    days = hours // 24
    if days < 30:
        return f"{days} day{'s' if days > 1 else ''} ago"
    months = days // 30
    return f"{months} mo{'s' if months > 1 else ''} ago"


class UserActivityLogViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = UserActivityLog.objects.all().order_by('-created_at')
    serializer_class = UserActivityLogSerializer
    permission_classes = [permissions.IsAuthenticated]
    user_field = 'user'


class DailyAnalyticsViewSet(viewsets.ModelViewSet):
    queryset = DailyAnalytics.objects.all().order_by('-analytics_date')
    serializer_class = DailyAnalyticsSerializer
    permission_classes = [IsAdmin]


class AdminDashboardView(APIView):
    """
    Unified Admin Dashboard Telemetry API.
    Provides complete real-time KPIs, revenue chart datasets,
    recent registered users, top performing courses, and user role distribution.
    """
    permission_classes = [IsAdmin]

    def get(self, request):
        now = timezone.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        time_range = (request.query_params.get('time_range') or 'Last 30 Days').strip()
        range_days_map = {
            'Today': 1,
            'Last 7 Days': 7,
            'Last 30 Days': 30,
            'This Year': 365,
        }
        window_days = range_days_map.get(time_range, 30)
        last_window = now - timedelta(days=window_days)
        prev_window = last_window - timedelta(days=window_days)
        last_30_days = now - timedelta(days=30)

        # 1. Total Metrics & Real-time Counts
        total_users = User.objects.filter(is_active=True).count()
        total_courses = Course.objects.count()
        published_courses = Course.objects.filter(status='published').count()
        total_enrollments = Enrollment.objects.count()

        # Revenue Calculation (Completed orders + Paid enrollments fallback)
        order_rev = Order.objects.filter(status='completed').aggregate(Sum('total_amount'))['total_amount__sum'] or 0.00
        if float(order_rev) == 0:
            enrolled_rev = Enrollment.objects.filter(course__price__gt=0).aggregate(Sum('course__price'))['course__price__sum'] or 0.00
            total_revenue = float(enrolled_rev)
        else:
            total_revenue = float(order_rev)

        # Growth Rate Calculations (Comparing trailing window vs previous window)
        def calc_growth(current_count, prev_count):
            if prev_count > 0:
                growth = round(((current_count - prev_count) / prev_count) * 100)
                return f"{'+' if growth >= 0 else ''}{growth}%"
            elif current_count > 0:
                return f"+{current_count * 100 if current_count <= 2 else 100}%"
            return "+0%"

        u_curr = User.objects.filter(created_at__gte=last_window).count()
        u_prev = User.objects.filter(created_at__gte=prev_window, created_at__lt=last_window).count()
        user_growth = calc_growth(u_curr, u_prev)

        c_curr = Course.objects.filter(created_at__gte=last_window).count()
        c_prev = Course.objects.filter(created_at__gte=prev_window, created_at__lt=last_window).count()
        course_growth = calc_growth(c_curr, c_prev)

        e_curr = Enrollment.objects.filter(enrolled_at__gte=last_window).count()
        e_prev = Enrollment.objects.filter(enrolled_at__gte=prev_window, enrolled_at__lt=last_window).count()
        enrollment_growth = calc_growth(e_curr, e_prev)

        rev_curr = float(
            Order.objects.filter(status='completed', created_at__gte=last_window).aggregate(Sum('total_amount'))['total_amount__sum'] or 0.0
        )
        rev_prev = float(
            Order.objects.filter(status='completed', created_at__gte=prev_window, created_at__lt=last_window).aggregate(Sum('total_amount'))['total_amount__sum'] or 0.0
        )
        revenue_growth = calc_growth(rev_curr, rev_prev)

        # 2. Real Client & Enrollment Overview Datasets (Week, Month, Year)
        non_client_ids = set(
            User.objects.filter(Q(is_staff=True) | Q(is_superuser=True)).values_list('id', flat=True)
        )
        non_client_ids.update(StaffProfile.objects.values_list('user_id', flat=True))
        non_client_ids.update(InstructorProfile.objects.values_list('user_id', flat=True))

        def build_bucket(start_dt, end_dt, date_label):
            client_count = (
                User.objects.filter(is_active=True, created_at__gte=start_dt, created_at__lt=end_dt)
                .exclude(id__in=non_client_ids)
                .count()
            )
            enr_count = Enrollment.objects.filter(enrolled_at__gte=start_dt, enrolled_at__lt=end_dt).count()
            total_count = client_count + enr_count
            return {
                'date': date_label,
                'amount': total_count,
                'clients': client_count,
                'enrollments': enr_count,
                'label': f"{client_count} clients · {enr_count} enrollments",
            }

        def summarize_dataset(points, labels):
            total_val = sum(p['amount'] for p in points)
            peak = max(points, key=lambda p: p['amount']) if points else {'date': now.strftime('%b %d'), 'amount': 0, 'label': '0'}
            return {
                'labels': labels,
                'points': points,
                'total': total_val,
                'highest': {
                    'date': peak['date'],
                    'amount': peak['amount'],
                    'label': str(peak['amount']),
                },
            }

        # Week Dataset: 7 daily buckets ending today
        week_points = []
        week_labels = []
        for i in range(6, -1, -1):
            b_start = today_start - timedelta(days=i)
            b_end = b_start + timedelta(days=1)
            lbl = b_start.strftime('%a %d')
            week_labels.append(lbl)
            week_points.append(build_bucket(b_start, b_end, lbl))

        # Month Dataset: 10 3-day buckets covering the trailing 30 days ending today
        month_start = today_start - timedelta(days=29)
        month_points = []
        for idx in range(10):
            b_start = month_start + timedelta(days=idx * 3)
            b_end = min(today_start + timedelta(days=1), b_start + timedelta(days=3))
            lbl_dt = b_end - timedelta(days=1)
            month_points.append(build_bucket(b_start, b_end, lbl_dt.strftime('%b %d')))
        month_labels = [
            month_start.strftime('%b %d'),
            (month_start + timedelta(days=7)).strftime('%b %d'),
            (month_start + timedelta(days=14)).strftime('%b %d'),
            (month_start + timedelta(days=21)).strftime('%b %d'),
            today_start.strftime('%b %d'),
        ]

        # Year Dataset: 12 monthly buckets ending this month
        current_month_start = today_start.replace(day=1)
        year_points = []
        for i in range(11, -1, -1):
            b_start = current_month_start - relativedelta(months=i)
            b_end = b_start + relativedelta(months=1)
            year_points.append(build_bucket(b_start, b_end, b_start.strftime('%b')))
        year_labels = [year_points[idx]['date'] for idx in (0, 2, 4, 6, 8, 11)]

        revenue_chart = {
            'Month': summarize_dataset(month_points, month_labels),
            'Week': summarize_dataset(week_points, week_labels),
            'Year': summarize_dataset(year_points, year_labels),
        }

        # 3. Recent 5 Registered Users
        recent_users_list = []
        recent_users_qs = User.objects.filter(is_active=True).order_by('-created_at')[:5]

        for u in recent_users_qs:
            is_staff_user = u.is_staff or u.is_superuser or StaffProfile.objects.filter(user=u).exists()
            is_inst_user = InstructorProfile.objects.filter(user=u).exists()
            
            if is_staff_user:
                role = 'Staff'
                role_badge = 'bg-[#eafbf3] text-[#10b981]'
            elif is_inst_user:
                role = 'Instructor'
                role_badge = 'bg-[#f4edff] text-[#8b5cf6]'
            else:
                role = 'Client'
                role_badge = 'bg-[#edf4ff] text-[#2563eb]'

            name = u.get_full_name() or u.username or u.email.split('@')[0].capitalize()
            parts = name.split()
            initials = ("".join([p[0].upper() for p in parts[:2]])) if parts else "U"

            recent_users_list.append({
                'id': u.id,
                'name': name,
                'email': u.email,
                'role': role,
                'role_badge_bg': role_badge,
                'time_ago': format_time_ago(u.created_at),
                'avatar': u.profile_image or '',
                'initials': initials,
                'created_at': u.created_at.isoformat() if u.created_at else None,
            })

        # 4. Top Performing Courses
        top_courses_list = []
        courses_qs = Course.objects.annotate(students_count=Count('enrollments')).order_by('-students_count', '-id')[:3]
        spark_colors = ['#2563eb', '#8b5cf6', '#f59e0b']

        def build_course_spark_path(course_obj):
            bucket_counts = []
            for b_idx in range(6):
                b_start = today_start - timedelta(days=(5 - b_idx) * 5 + 4)
                b_end = b_start + timedelta(days=5)
                bucket_counts.append(
                    Enrollment.objects.filter(course=course_obj, enrolled_at__gte=b_start, enrolled_at__lt=b_end).count()
                )
            max_cnt = max(bucket_counts) if bucket_counts else 0
            if max_cnt <= 0:
                return 'M 2 18 L 58 18'
            coords = []
            for i, cnt in enumerate(bucket_counts):
                x = 2 + (i / 5) * 56
                y = 18 - (cnt / max_cnt) * 14
                coords.append(f"{x:.1f} {y:.1f}")
            return "M " + " L ".join(coords)

        for idx, c in enumerate(courses_qs):
            # Calculate review rating from real approved reviews only
            avg_r = c.reviews.filter(is_approved=True).aggregate(Avg('rating'))['rating__avg']
            rating_str = f"{float(avg_r):.1f}" if avg_r is not None else "0.0"

            # Course revenue from completed orders or actual course price
            order_rev = OrderItem.objects.filter(course=c, order__status='completed').aggregate(Sum('total_price'))['total_price__sum']
            c_revenue = float(order_rev) if order_rev is not None else float(c.price * c.students_count)

            # Students count formatting
            st_count = c.students_count
            st_str = f"{st_count / 1000:.1f}K Students" if st_count >= 1000 else f"{st_count} Students"

            top_courses_list.append({
                'id': c.id,
                'title': c.title,
                'thumbnail': c.thumbnail or '',
                'students': st_str,
                'students_count': st_count,
                'rating': rating_str,
                'revenue': f"${c_revenue:,.0f}",
                'revenue_amount': c_revenue,
                'spark_color': spark_colors[idx % len(spark_colors)],
                'spark_path': build_course_spark_path(c),
            })

        # 5. Platform User Breakdown Stats (consistent with active users & roles)
        active_users_qs = User.objects.filter(is_active=True)
        staff_ids = set(
            active_users_qs.filter(
                Q(is_staff=True) | Q(is_superuser=True) | Q(staff_profile__isnull=False)
            ).values_list('id', flat=True)
        )
        instructor_ids = set(
            active_users_qs.filter(instructor_profile__isnull=False)
            .exclude(id__in=staff_ids)
            .values_list('id', flat=True)
        )
        staff_count = len(staff_ids)
        instructor_count = len(instructor_ids)
        client_count = max(0, total_users - staff_count - instructor_count)

        if total_users > 0:
            client_pct = round((client_count / total_users) * 100)
            instructor_pct = round((instructor_count / total_users) * 100)
            staff_pct = max(0, 100 - client_pct - instructor_pct)
        else:
            client_pct, instructor_pct, staff_pct = 0, 0, 0

        total_users_formatted = f"{total_users / 1000:.1f}K" if total_users >= 1000 else str(total_users)

        platform_stats = {
            'total_users': total_users,
            'total_users_formatted': total_users_formatted,
            'clients_percentage': client_pct,
            'instructors_percentage': instructor_pct,
            'staff_percentage': staff_pct,
            'clients_count': client_count,
            'instructors_count': instructor_count,
            'staff_count': staff_count,
        }

        # 6. Backward Compatible Overview Dictionary
        monthly_rev = float(
            Order.objects.filter(status='completed', created_at__gte=last_30_days).aggregate(Sum('total_amount'))['total_amount__sum'] or 0.0
        )
        avg_completion = Enrollment.objects.aggregate(Avg('progress_percentage'))['progress_percentage__avg']

        overview = {
            'total_users': total_users,
            'total_students': total_users,
            'total_courses': total_courses,
            'published_courses': published_courses,
            'total_enrollments': total_enrollments,
            'active_enrollments': total_enrollments,
            'total_revenue': float(total_revenue),
            'monthly_revenue': monthly_rev,
            'completion_rate': round(float(avg_completion), 1) if avg_completion is not None else 0.0,
            'pending_approvals': Course.objects.filter(status='pending').count(),
        }

        kpi = {
            'total_users': total_users,
            'users_growth': user_growth,
            'total_courses': total_courses,
            'courses_growth': course_growth,
            'total_revenue': total_revenue,
            'revenue_growth': revenue_growth,
            'total_enrollments': total_enrollments,
            'enrollments_growth': enrollment_growth,
        }

        return Response({
            'kpi': kpi,
            'overview': overview,
            'revenue_chart': revenue_chart,
            'recent_users': recent_users_list,
            'top_courses': top_courses_list,
            'platform_stats': platform_stats,
        })


class ReportsView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        enrollments_by_course = Enrollment.objects.values('course__title').annotate(count=Count('id')).order_by('-count')[:10]
        daily_metrics = DailyAnalytics.objects.order_by('-analytics_date')[:30]

        return Response({
            'top_courses': list(enrollments_by_course),
            'daily_analytics': DailyAnalyticsSerializer(daily_metrics, many=True).data,
        })
