from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from django.db.models import Avg, Q, Count
from ..models import Course, CourseCategory
from ..serializers.courses import CourseSerializer, CourseCategorySerializer
from ..courses__permissions import IsAdminOrReadOnly, is_staff_or_admin_user
from apps.roles_permissions.roles_permissions__permissions import IsAdmin, IsAdminOrReadOnly, IsStaffOrAdminOrReadOnly, is_admin_user
from apps.staff.models import StaffCourseAssignment
from rest_framework.exceptions import PermissionDenied
from django.contrib.auth import get_user_model
from apps.admin.audit_logs__utils import log_audit_event
from apps.roles_permissions.roles_permissions__permissions import is_account_manager_user

User = get_user_model()


is_admin_or_staff_user = is_account_manager_user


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
            from apps.students.models import Enrollment

            all_courses = list(Course.objects.all().only('id', 'approval_status', 'reviews'))
            per_course_avgs = []
            verified_reviews_count = 0
            for c in all_courses:
                approved_ratings = [float(r.get('rating') or 0) for r in (c.reviews or []) if r.get('is_approved')]
                verified_reviews_count += len(approved_ratings)
                if approved_ratings:
                    per_course_avgs.append(sum(approved_ratings) / len(approved_ratings))
            avg_rating = (
                round(sum(round(r, 1) for r in per_course_avgs) / len(per_course_avgs), 2)
                if per_course_avgs
                else 0.0
            )
            payload['stats'] = {
                'total_courses': len(all_courses),
                'published_count': sum(1 for c in all_courses if c.approval_status == 'approved'),
                'pending_count': sum(1 for c in all_courses if c.approval_status == 'pending'),
                'total_enrollments': Enrollment.objects.filter(course__isnull=False).count(),
                'avg_rating': avg_rating,
                'verified_reviews_count': verified_reviews_count,
            }
        return Response(payload)


class CourseViewSet(viewsets.ModelViewSet):
    queryset = Course.objects.all().select_related('category', 'instructor', 'updated_by').order_by('-id')
    serializer_class = CourseSerializer
    permission_classes = [IsStaffOrAdminOrReadOnly]
    permission_map = {
        'POST': 'course.create',
        'PUT': 'course.update',
        'PATCH': 'course.update',
        'DELETE': 'course.delete',
    }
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
        qs = Course.objects.all().select_related('category', 'instructor', 'updated_by').order_by('-id')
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
            raise PermissionDenied("Authentication is required to create a course.")
        if not is_admin_user(user):
            course = serializer.save(instructor=user, updated_by=user, approval_status='pending')
        else:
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
                from apps.students.notifications__services import broadcast_notification
                broadcast_notification(
                    title=f"New Course Launched: {course.title}",
                    message=f"Explore our newly launched course '{course.title}' in the catalog.",
                    notification_type='marketing',
                    target_group='Students',
                    reference_id=course.id,
                )
            except Exception:
                pass

    def get_permissions(self):
        if self.action == 'destroy':
            return [IsAdmin()]
        return super().get_permissions()

    def _validate_staff_course_scope(self, course):
        user = self.request.user
        if is_admin_user(user):
            return
        assigned = bool(
            course
            and (
                course.instructor_id == user.pk
                or StaffCourseAssignment.objects.filter(
                    staff_id=user.pk, course_id=course.pk, status='active'
                ).exists()
            )
        )
        if not assigned:
            raise PermissionDenied("Staff can manage only courses assigned to them.")

    def perform_update(self, serializer):
        prev_status = getattr(serializer.instance, 'approval_status', None)
        user = self.request.user
        self._validate_staff_course_scope(serializer.instance)
        if not is_admin_user(user):
            requested_instructor = serializer.validated_data.get('instructor')
            if requested_instructor and requested_instructor.pk != user.pk:
                raise PermissionDenied("Staff cannot reassign course ownership.")
            requested_approval = serializer.validated_data.get('approval_status')
            if requested_approval and requested_approval != serializer.instance.approval_status:
                raise PermissionDenied("Only administrators can approve or reject courses.")
        course = serializer.save(updated_by=user)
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
                from apps.students.notifications__services import broadcast_notification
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
        self._validate_staff_course_scope(instance)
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


class CourseWishlistViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def list(self, request):
        user = request.user
        if not user or not user.is_authenticated:
            return Response([])
        courses = Course.objects.all().select_related('category', 'instructor')
        items = []
        for c in courses:
            if user.id in (c.wishlist_user_ids or []):
                items.append({
                    'id': c.id,
                    'user': user.id,
                    'course': CourseSerializer(c).data,
                    'course_id': c.id,
                    'created_at': c.updated_at.isoformat() if c.updated_at else None,
                })
        return Response(items)

    def create(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        course_id = request.data.get('course_id') or request.data.get('course')
        if not course_id:
            return Response({'error': 'course_id is required'}, status=status.HTTP_400_BAD_REQUEST)
        course = Course.objects.filter(id=course_id).first()
        if not course:
            return Response({'error': 'Course not found'}, status=status.HTTP_404_NOT_FOUND)
        uids = list(course.wishlist_user_ids or [])
        created = request.user.id not in uids
        if created:
            uids.append(request.user.id)
            course.wishlist_user_ids = uids
            course.save(update_fields=['wishlist_user_ids'])
        return Response(
            {
                'id': course.id,
                'user': request.user.id,
                'course': CourseSerializer(course).data,
                'course_id': course.id,
                'created_at': course.updated_at.isoformat() if course.updated_at else None,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def destroy(self, request, pk=None):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        course = Course.objects.filter(id=pk).first()
        if not course:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        uids = [uid for uid in (course.wishlist_user_ids or []) if uid != request.user.id]
        course.wishlist_user_ids = uids
        course.save(update_fields=['wishlist_user_ids'])
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated], url_path='toggle')
    def toggle(self, request):
        course_id = request.data.get('course_id') or request.data.get('course')
        if not course_id:
            return Response({'error': 'course_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        course = Course.objects.filter(id=course_id).first()
        if not course:
            return Response({'error': 'Course not found'}, status=status.HTTP_404_NOT_FOUND)

        uids = list(course.wishlist_user_ids or [])
        if request.user.id in uids:
            course.wishlist_user_ids = [uid for uid in uids if uid != request.user.id]
            course.save(update_fields=['wishlist_user_ids'])
            return Response({'status': 'removed', 'wishlisted': False})

        uids.append(request.user.id)
        course.wishlist_user_ids = uids
        course.save(update_fields=['wishlist_user_ids'])
        return Response({'status': 'added', 'wishlisted': True, 'id': course.id}, status=status.HTTP_201_CREATED)


__all__ = ['CourseCategoryViewSet', 'CourseViewSet', 'CourseWishlistViewSet']
