from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Q
from .models import CourseReview
from .serializers import CourseReviewSerializer
from . import models
import inspect
import sys

class CourseReviewViewSet(viewsets.ModelViewSet):
    queryset = CourseReview.objects.all().select_related('course', 'student')
    serializer_class = CourseReviewSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        qs = CourseReview.objects.all().select_related('course', 'student')

        is_admin_or_staff = user.is_authenticated and (
            user.is_superuser or user.is_staff or getattr(user, 'role', '') in ['admin', 'staff']
        )

        approved_param = self.request.query_params.get('is_approved')
        if approved_param is not None:
            if approved_param.lower() in ['true', '1']:
                qs = qs.filter(is_approved=True)
            elif approved_param.lower() in ['false', '0']:
                qs = qs.filter(is_approved=False)
        elif not is_admin_or_staff:
            # Public and student view: show only approved reviews (and student's own review if logged in)
            if user.is_authenticated:
                qs = qs.filter(Q(is_approved=True) | Q(student=user))
            else:
                qs = qs.filter(is_approved=True)

        course_param = self.request.query_params.get('course') or self.request.query_params.get('course_id')
        if course_param:
            qs = qs.filter(course_id=course_param)

        return qs.order_by('-created_at')

    def perform_create(self, serializer):
        user = self.request.user
        is_admin = user.is_superuser or getattr(user, 'role', '') == 'admin'
        # Client reviews require admin approval by default
        serializer.save(student=user, is_approved=is_admin)

    def create(self, request, *args, **kwargs):
        course_id = request.data.get('course') or request.data.get('course_id')
        if course_id and request.user.is_authenticated:
            existing = CourseReview.objects.filter(course_id=course_id, student=request.user).first()
            if existing:
                serializer = self.get_serializer(existing, data=request.data, partial=True)
                serializer.is_valid(raise_exception=True)
                updated = serializer.save(is_approved=False)
                return Response(self.get_serializer(updated).data, status=status.HTTP_200_OK)

        return super().create(request, *args, **kwargs)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def approve(self, request, pk=None):
        if not (request.user.is_staff or request.user.is_superuser or getattr(request.user, 'role', '') in ['admin', 'staff']):
            return Response({'detail': 'Only admins can approve reviews.'}, status=status.HTTP_403_FORBIDDEN)
        
        review = self.get_object()
        review.is_approved = True
        review.save(update_fields=['is_approved', 'updated_at'])
        return Response(self.get_serializer(review).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def reject(self, request, pk=None):
        if not (request.user.is_staff or request.user.is_superuser or getattr(request.user, 'role', '') in ['admin', 'staff']):
            return Response({'detail': 'Only admins can reject reviews.'}, status=status.HTTP_403_FORBIDDEN)
        
        review = self.get_object()
        review.is_approved = False
        review.save(update_fields=['is_approved', 'updated_at'])
        return Response(self.get_serializer(review).data, status=status.HTTP_200_OK)


# Dynamically export ModelViewSets for other models in the app
__all__ = ['CourseReviewViewSet']

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract:
        viewset_name = f"{name}ViewSet"
        if viewset_name not in globals():
            serializer_name = f"{name}Serializer"
            ser_cls = getattr(sys.modules['apps.reviews.serializers'], serializer_name, None)
            
            viewset_cls = type(
                viewset_name,
                (viewsets.ModelViewSet,),
                {
                    'queryset': obj.objects.all(),
                    'serializer_class': ser_cls,
                    'permission_classes': [permissions.IsAuthenticatedOrReadOnly],
                }
            )
            setattr(sys.modules[__name__], viewset_name, viewset_cls)
            __all__.append(viewset_name)
