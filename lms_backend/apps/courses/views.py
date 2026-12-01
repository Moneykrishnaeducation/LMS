from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from django.db.models import Avg, Q, Count
from .models import Course, CourseCategory, CourseWishlist
from .serializers import CourseSerializer, CourseCategorySerializer, CourseWishlistSerializer
from .permissions import IsAdminOrReadOnly
from django.contrib.auth import get_user_model
from apps.audit_logs.utils import log_audit_event

User = get_user_model()


def is_admin_or_staff_user(user):
    if not user or not user.is_authenticated:
        return False
    if getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
        return True
    if hasattr(user, 'user_roles'):
        codes = list(user.user_roles.values_list('role__code', flat=True))
        for c in codes:
            c_low = c.lower()
            if 'admin' in c_low or 'staff' in c_low or 'support' in c_low:
                return True
    return False


class CourseCategoryViewSet(viewsets.ModelViewSet):
    queryset = CourseCategory.objects.annotate(courses_count=Count('courses')).order_by('name')
    serializer_class = CourseCategorySerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = CourseCategory.objects.annotate(courses_count=Count('courses')).order_by('name')
        user = getattr(self.request, 'user', None)
        is_admin_or_staff = is_admin_or_staff_user(user)
        params = getattr(self.request, 'query_params', None) or getattr(self.request, 'GET', {})

        is_active_param = params.get('is_active')
        if is_active_param is not None:
            if str(is_active_param).lower() in ('true', '1'):
                qs = qs.filter(is_active=True)
            elif str(is_active_param).lower() in ('false', '0'):
                qs = qs.filter(is_active=False)
        elif not is_admin_or_staff:
            # Public clients, students, and unauthenticated users ONLY see active categories
            qs = qs.filter(is_active=True)
        return qs

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        cat_id = instance.id
        name = instance.name
        self.perform_destroy(instance)
        log_audit_event(
            action='COURSE_CATEGORY_DELETED',
            module='courses',
            user=request.user if request.user.is_authenticated else None,
            request=request,
            object_type='CourseCategory',
            object_id=str(cat_id),
            old_values={'name': name}
        )
        return Response({
            'success': True,
            'message': f"Category '{name}' deleted successfully",
            'id': cat_id
        }, status=status.HTTP_200_OK)


class CoursePagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        payload = {
            'count': self.page.paginator.count,
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data,
        }
        request = getattr(self, 'request', None)
        params = (getattr(request, 'query_params', None) or getattr(request, 'GET', {})) if request else {}
        if str(params.get('include_stats', '')).lower() in ('1', 'true') and is_admin_or_staff_user(getattr(request, 'user', None)):
            from apps.enrollments.models import Enrollment
            from apps.reviews.models import CourseReview

            all_courses = Course.objects.all()
            per_course_avgs = list(
                all_courses.annotate(avg_r=Avg('reviews__rating', filter=Q(reviews__is_approved=True)))
                .filter(avg_r__isnull=False)
                .values_list('avg_r', flat=True)
            )
            avg_rating = (
                round(sum(round(float(r), 1) for r in per_course_avgs) / len(per_course_avgs), 2)
                if per_course_avgs
                else 0.0
            )
            payload['stats'] = {
                'total_courses': all_courses.count(),
                'published_count': all_courses.filter(approval_status='approved').count(),
                'pending_count': all_courses.filter(approval_status='pending').count(),
                'total_enrollments': Enrollment.objects.filter(course__isnull=False).count(),
                'avg_rating': avg_rating,
                'verified_reviews_count': CourseReview.objects.filter(is_approved=True, course__isnull=False).count(),
            }
        return Response(payload)


class CourseViewSet(viewsets.ModelViewSet):
    queryset = Course.objects.all().select_related('category', 'instructor', 'updated_by').prefetch_related('sections__lessons').order_by('-id')
    serializer_class = CourseSerializer
    permission_classes = [IsAdminOrReadOnly]
    pagination_class = CoursePagination
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        'title',
        'subtitle',
        'description',
        'instructor__first_name',
        'instructor__last_name',
        'instructor__username',
        'instructor__email',
        'updated_by__first_name',
        'updated_by__last_name',
        'updated_by__username',
        'updated_by__email',
        'category__name',
    ]
    ordering_fields = ['id', 'title', 'price', 'created_at', 'duration_minutes']

    def get_queryset(self):
        qs = Course.objects.all().select_related('category', 'instructor', 'updated_by').prefetch_related('sections__lessons').order_by('-id')
        user = getattr(self.request, 'user', None)
        is_admin_or_staff = is_admin_or_staff_user(user)
        params = getattr(self.request, 'query_params', None) or getattr(self.request, 'GET', {})

        # Approval status filter
        approval = params.get('approval_status')
        if approval:
            if is_admin_or_staff:
                if approval != 'all':
                    qs = qs.filter(approval_status=approval)
            else:
                # Non-staff/public can only query approved courses
                qs = qs.filter(approval_status='approved')
        else:
            # If no approval query param:
            # Staff & admin see all courses (moderation queue)
            # Authenticated instructor sees their own courses + all approved courses
            # Public clients, guests, students, and landing pages ONLY see approved courses
            if is_admin_or_staff:
                pass
            elif user and user.is_authenticated:
                qs = qs.filter(Q(approval_status='approved') | Q(instructor=user))
            else:
                qs = qs.filter(approval_status='approved')
        
        # Category filter (by id or slug)
        category = params.get('category')
        if category:
            if category.isdigit():
                qs = qs.filter(category_id=int(category))
            else:
                qs = qs.filter(Q(category__slug=category) | Q(category__name__iexact=category))
            if not is_admin_or_staff or approval == 'approved':
                qs = qs.filter(category__is_active=True)

        # Hidden category filtering:
        # Non-staff/public visitors or any query for approved catalog courses MUST NOT receive courses from hidden categories
        if not is_admin_or_staff or approval == 'approved':
            qs = qs.filter(Q(category__isnull=True) | Q(category__is_active=True))

        # Level filter
        level = params.get('level')
        if level:
            qs = qs.filter(course_level=level)

        # Status filter
        status_param = params.get('status')
        if status_param and status_param != 'all':
            qs = qs.filter(status=status_param)

        # Instructor filter
        instructor = params.get('instructor')
        if instructor:
            if instructor.isdigit():
                qs = qs.filter(instructor_id=int(instructor))

        # Search filter
        search = params.get('search')
        if search:
            qs = qs.filter(
                Q(title__icontains=search) |
                Q(subtitle__icontains=search) |
                Q(description__icontains=search) |
                Q(instructor__first_name__icontains=search) |
                Q(instructor__last_name__icontains=search) |
                Q(instructor__username__icontains=search) |
                Q(instructor__email__icontains=search) |
                Q(updated_by__first_name__icontains=search) |
                Q(updated_by__last_name__icontains=search) |
                Q(updated_by__username__icontains=search) |
                Q(updated_by__email__icontains=search) |
                Q(category__name__icontains=search)
            )

        return qs

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        user = request.user
        is_admin_or_staff = is_admin_or_staff_user(user)
        if instance.approval_status != 'approved':
            if not is_admin_or_staff and (not user or not user.is_authenticated or instance.instructor_id != user.id):
                return Response(
                    {'detail': 'This course is pending administrator review and approval.'},
                    status=status.HTTP_403_FORBIDDEN
                )
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    def perform_create(self, serializer):
        user = self.request.user
        if not user or not user.is_authenticated:
            user = User.objects.filter(is_staff=True).first() or User.objects.first()
        course = serializer.save(instructor=user, updated_by=user)
        log_audit_event(
            action='COURSE_CREATED',
            module='courses',
            user=user,
            request=self.request,
            object_type='Course',
            object_id=str(course.id),
            new_values={'title': course.title, 'is_published': getattr(course, 'is_published', False)}
        )
        if getattr(course, 'approval_status', '') == 'approved':
            try:
                from apps.notifications.services import broadcast_notification
                broadcast_notification(
                    title=f"New Course Launched: {course.title}",
                    message=f"Explore our newly launched course '{course.title}' in the catalog.",
                    notification_type='marketing',
                    target_group='Students',
                    reference_id=course.id,
                )
            except Exception:
                pass

    def perform_update(self, serializer):
        prev_status = getattr(serializer.instance, 'approval_status', None)
        user = self.request.user if (self.request.user and self.request.user.is_authenticated) else None
        if user:
            course = serializer.save(updated_by=user)
        else:
            course = serializer.save()
        log_audit_event(
            action='COURSE_UPDATED',
            module='courses',
            user=user,
            request=self.request,
            object_type='Course',
            object_id=str(course.id),
            new_values={'title': course.title, 'is_published': getattr(course, 'is_published', False)}
        )
        if prev_status != 'approved' and getattr(course, 'approval_status', '') == 'approved':
            try:
                from apps.notifications.services import broadcast_notification
                broadcast_notification(
                    title=f"New Course Available: {course.title}",
                    message=f"'{course.title}' has been approved and is now live in the course catalog.",
                    notification_type='marketing',
                    target_group='Students',
                    reference_id=course.id,
                )
            except Exception:
                pass

    def destroy(self, request, *args, **kwargs):
        """
        [DELETE ACTION] Deletes course instance and returns structured JSON confirmation.
        Associated CourseSections and CourseLessons are CASCADE deleted.
        """
        instance = self.get_object()
        course_id = instance.id
        course_title = instance.title
        self.perform_destroy(instance)
        log_audit_event(
            action='COURSE_DELETED',
            module='courses',
            user=request.user if request.user.is_authenticated else None,
            request=request,
            object_type='Course',
            object_id=str(course_id),
            old_values={'title': course_title}
        )
        return Response({
            'success': True,
            'message': f"Course '{course_title}' deleted successfully",
            'id': course_id
        }, status=status.HTTP_200_OK)


class CourseWishlistViewSet(viewsets.ModelViewSet):
    serializer_class = CourseWishlistSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return CourseWishlist.objects.none()
        return CourseWishlist.objects.filter(user=user).select_related('course', 'course__category', 'course__instructor')

    def create(self, request, *args, **kwargs):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        course_id = request.data.get('course_id') or request.data.get('course')
        if not course_id:
            return Response({'error': 'course_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        course = Course.objects.filter(id=course_id).first()
        if not course:
            return Response({'error': 'Course not found'}, status=status.HTTP_404_NOT_FOUND)

        item, created = CourseWishlist.objects.get_or_create(
            user=request.user,
            course=course
        )
        serializer = self.get_serializer(item)
        return Response(serializer.data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated], url_path='toggle')
    def toggle(self, request):
        course_id = request.data.get('course_id') or request.data.get('course')
        if not course_id:
            return Response({'error': 'course_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        item = CourseWishlist.objects.filter(user=request.user, course_id=course_id).first()
        if item:
            item.delete()
            return Response({'status': 'removed', 'wishlisted': False})
        else:
            course = Course.objects.filter(id=course_id).first()
            if not course:
                return Response({'error': 'Course not found'}, status=status.HTTP_404_NOT_FOUND)
            created = CourseWishlist.objects.create(user=request.user, course=course)
            return Response({'status': 'added', 'wishlisted': True, 'id': created.id}, status=status.HTTP_201_CREATED)


__all__ = ['CourseCategoryViewSet', 'CourseViewSet', 'CourseWishlistViewSet']
