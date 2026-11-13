from rest_framework import viewsets, permissions, filters
from django.db.models import Q
from .models import Course, CourseCategory
from .serializers import CourseSerializer, CourseCategorySerializer
from django.contrib.auth import get_user_model

User = get_user_model()


class CourseCategoryViewSet(viewsets.ModelViewSet):
    queryset = CourseCategory.objects.all().order_by('name')
    serializer_class = CourseCategorySerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]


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
        serializer.save(instructor=user)


__all__ = ['CourseCategoryViewSet', 'CourseViewSet']
