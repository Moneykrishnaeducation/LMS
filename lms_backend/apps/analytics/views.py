from rest_framework import viewsets, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Count, Sum
from django.contrib.auth import get_user_model

from .models import UserActivityLog, DailyAnalytics
from .serializers import UserActivityLogSerializer, DailyAnalyticsSerializer
from apps.courses.models import Course
from apps.enrollments.models import Enrollment
from apps.payments.models import Order

User = get_user_model()


class UserActivityLogViewSet(viewsets.ModelViewSet):
    queryset = UserActivityLog.objects.all().order_by('-created_at')
    serializer_class = UserActivityLogSerializer
    permission_classes = [permissions.IsAuthenticated]


class DailyAnalyticsViewSet(viewsets.ModelViewSet):
    queryset = DailyAnalytics.objects.all().order_by('-analytics_date')
    serializer_class = DailyAnalyticsSerializer
    permission_classes = [permissions.IsAdminUser]


class AdminDashboardView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        total_students = User.objects.filter(is_active=True).count()
        total_courses = Course.objects.count()
        published_courses = Course.objects.filter(status='published').count()
        total_enrollments = Enrollment.objects.count()
        total_revenue = Order.objects.filter(status='completed').aggregate(Sum('total_amount'))['total_amount__sum'] or 0.00
        recent_orders = Order.objects.order_by('-created_at')[:5].values('order_number', 'total_amount', 'status', 'created_at')

        return Response({
            'overview': {
                'total_users': total_students,
                'total_courses': total_courses,
                'published_courses': published_courses,
                'total_enrollments': total_enrollments,
                'total_revenue': float(total_revenue),
            },
            'recent_orders': list(recent_orders),
        })


class ReportsView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        enrollments_by_course = Enrollment.objects.values('course__title').annotate(count=Count('id')).order_by('-count')[:10]
        daily_metrics = DailyAnalytics.objects.order_by('-analytics_date')[:30]

        return Response({
            'top_courses': list(enrollments_by_course),
            'daily_analytics': DailyAnalyticsSerializer(daily_metrics, many=True).data,
        })
