from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Q
from .models import Course, CourseCategory, CourseWishlist
from .serializers import CourseSerializer, CourseCategorySerializer, CourseWishlistSerializer
from django.contrib.auth import get_user_model
from apps.audit_logs.utils import log_audit_event

User = get_user_model()


class CourseCategoryViewSet(viewsets.ModelViewSet):
    queryset = CourseCategory.objects.all().order_by('name')
    serializer_class = CourseCategorySerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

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


class CourseViewSet(viewsets.ModelViewSet):
    queryset = Course.objects.all().select_related('category', 'instructor').prefetch_related('sections__lessons').order_by('-id')
    serializer_class = CourseSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'subtitle', 'description', 'instructor__first_name', 'instructor__last_name', 'instructor__username', 'category__name']
    ordering_fields = ['id', 'title', 'price', 'created_at', 'duration_minutes']

    def get_queryset(self):
        qs = Course.objects.all().select_related('category', 'instructor').prefetch_related('sections__lessons').order_by('-id')
        
        # Category filter (by id or slug)
        category = self.request.query_params.get('category')
        if category:
            if category.isdigit():
                qs = qs.filter(category_id=int(category))
            else:
                qs = qs.filter(Q(category__slug=category) | Q(category__name__iexact=category))

        # Level filter
        level = self.request.query_params.get('level')
        if level:
            qs = qs.filter(course_level=level)

        # Status filter
        status = self.request.query_params.get('status')
        if status:
            qs = qs.filter(status=status)

        # Approval status filter
        approval = self.request.query_params.get('approval_status')
        if approval:
            qs = qs.filter(approval_status=approval)

        # Instructor filter
        instructor = self.request.query_params.get('instructor')
        if instructor:
            if instructor.isdigit():
                qs = qs.filter(instructor_id=int(instructor))

        # Search filter
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(title__icontains=search) |
                Q(subtitle__icontains=search) |
                Q(description__icontains=search) |
                Q(instructor__first_name__icontains=search) |
                Q(instructor__last_name__icontains=search) |
                Q(category__name__icontains=search)
            )

        return qs

    def perform_create(self, serializer):
        user = self.request.user
        if not user or not user.is_authenticated:
            user = User.objects.filter(is_staff=True).first() or User.objects.first()
        course = serializer.save(instructor=user)
        log_audit_event(
            action='COURSE_CREATED',
            module='courses',
            user=user,
            request=self.request,
            object_type='Course',
            object_id=str(course.id),
            new_values={'title': course.title, 'price': str(course.price), 'is_published': getattr(course, 'is_published', False)}
        )

    def perform_update(self, serializer):
        course = serializer.save()
        log_audit_event(
            action='COURSE_UPDATED',
            module='courses',
            user=self.request.user if self.request.user.is_authenticated else None,
            request=self.request,
            object_type='Course',
            object_id=str(course.id),
            new_values={'title': course.title, 'price': str(course.price), 'is_published': getattr(course, 'is_published', False)}
        )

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
