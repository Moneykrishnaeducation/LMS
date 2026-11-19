import os
import uuid
from django.conf import settings
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from rest_framework import viewsets, permissions, filters, status
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from django.db.models import Q
from .models import CourseSection, CourseLesson, CourseResource
from .serializers import CourseSectionSerializer, CourseLessonSerializer, CourseResourceSerializer


class CourseSectionViewSet(viewsets.ModelViewSet):
    queryset = CourseSection.objects.all().prefetch_related('lessons').order_by('sort_order', 'id')
    serializer_class = CourseSectionSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'description']
    ordering_fields = ['sort_order', 'id', 'created_at']

    def get_queryset(self):
        qs = CourseSection.objects.all().prefetch_related('lessons').order_by('sort_order', 'id')
        course = self.request.query_params.get('course') or self.request.query_params.get('course_id')
        if course and course.isdigit():
            qs = qs.filter(course_id=int(course))
        return qs

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        sec_id = instance.id
        title = instance.title
        self.perform_destroy(instance)
        return Response({
            'success': True,
            'message': f"Module section '{title}' deleted successfully",
            'id': sec_id
        }, status=status.HTTP_200_OK)


class CourseLessonViewSet(viewsets.ModelViewSet):
    queryset = CourseLesson.objects.all().order_by('sort_order', 'id')
    serializer_class = CourseLessonSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'description', 'content']
    ordering_fields = ['sort_order', 'id', 'duration_seconds']

    def get_queryset(self):
        qs = CourseLesson.objects.all().order_by('sort_order', 'id')
        section = self.request.query_params.get('section') or self.request.query_params.get('section_id')
        if section and section.isdigit():
            qs = qs.filter(section_id=int(section))

        course = self.request.query_params.get('course') or self.request.query_params.get('course_id')
        if course and course.isdigit():
            qs = qs.filter(section__course_id=int(course))

        lesson_type = self.request.query_params.get('lesson_type')
        if lesson_type:
            qs = qs.filter(lesson_type=lesson_type)

        return qs

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        les_id = instance.id
        title = instance.title
        self.perform_destroy(instance)
        return Response({
            'success': True,
            'message': f"Lesson '{title}' deleted successfully",
            'id': les_id
        }, status=status.HTTP_200_OK)


class CourseResourceViewSet(viewsets.ModelViewSet):
    queryset = CourseResource.objects.all().order_by('id')
    serializer_class = CourseResourceSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = CourseResource.objects.all().order_by('id')
        lesson = self.request.query_params.get('lesson') or self.request.query_params.get('lesson_id')
        if lesson and lesson.isdigit():
            qs = qs.filter(lesson_id=int(lesson))
        return qs


class FileUploadView(APIView):
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, *args, **kwargs):
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({'error': 'No file was provided under the "file" field.'}, status=status.HTTP_400_BAD_REQUEST)

        # File classification
        ext = os.path.splitext(file_obj.name)[1].lower()
        folder = 'documents'
        file_type = 'file'

        if ext in ['.mp4', '.webm', '.ogg', '.mov', '.mkv', '.avi', '.m4v']:
            folder = 'videos'
            file_type = 'video'
        elif ext in ['.pdf']:
            folder = 'pdfs'
            file_type = 'pdf'
        elif ext in ['.ppt', '.pptx', '.pps', '.odp', '.key']:
            folder = 'presentations'
            file_type = 'ppt'
        elif ext in ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']:
            folder = 'images'
            file_type = 'image'
        elif ext in ['.zip', '.rar', '.tar', '.gz', '.7z']:
            folder = 'archives'
            file_type = 'zip'

        clean_name = os.path.splitext(file_obj.name)[0].replace(' ', '_')
        clean_name = "".join(c for c in clean_name if c.isalnum() or c in ('_', '-'))[:40] or 'file'
        unique_name = f"{clean_name}_{uuid.uuid4().hex[:8]}{ext}"
        relative_path = os.path.join('uploads', folder, unique_name).replace('\\', '/')

        saved_path = default_storage.save(relative_path, ContentFile(file_obj.read()))
        media_url = settings.MEDIA_URL + saved_path.replace('\\', '/')
        full_url = request.build_absolute_uri(media_url)

        return Response({
            'success': True,
            'url': media_url,
            'full_url': full_url,
            'filename': file_obj.name,
            'size': file_obj.size,
            'file_type': file_type,
            'extension': ext
        }, status=status.HTTP_201_CREATED)


__all__ = ['CourseSectionViewSet', 'CourseLessonViewSet', 'CourseResourceViewSet', 'FileUploadView']
