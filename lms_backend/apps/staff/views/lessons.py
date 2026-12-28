import os
import uuid
from django.conf import settings
from django.core.files.storage import default_storage
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from apps.staff.models import Course
from apps.staff.courses__permissions import IsAdminOrReadOnly, IsAdminOnly
from apps.students.models import Enrollment
from apps.roles_permissions.roles_permissions__permissions import IsStaffOrAdmin, IsStaffOrAdminOrReadOnly, is_admin_user, is_staff_or_admin_user
from apps.staff.models import StaffCourseAssignment



def _can_view_full_lesson(request, course, lesson):
    if is_staff_or_admin_user(request.user):
        return True
    if lesson.get("is_preview", False) or course.access_type == "free":
        return True
    if not request.user or not request.user.is_authenticated:
        return False
    return Enrollment.objects.filter(
        student=request.user,
        course=course,
        status__in=("active", "completed"),
    ).exists()


def _lesson_payload(request, course, lesson):
    payload = dict(lesson)
    if not _can_view_full_lesson(request, course, lesson):
        # Frontend hiding is not authorization: never return protected media URLs.
        payload["video_url"] = None
        payload["attachment_url"] = None
        payload["resources"] = []
        payload["content"] = None
        payload["is_locked"] = True
    else:
        payload["is_locked"] = False
    payload["course_id"] = course.pk
    return payload


class CourseSectionViewSet(viewsets.ViewSet):
    permission_classes = [IsStaffOrAdminOrReadOnly]

    def list(self, request):
        course_param = request.query_params.get('course') or request.query_params.get('course_id')
        qs = Course.objects.all().only('id', 'sections', 'access_type', 'approval_status').order_by('id')
        if not is_staff_or_admin_user(request.user):
            qs = qs.filter(approval_status="approved")
        if course_param and course_param.isdigit():
            qs = qs.filter(id=int(course_param))
        results = []
        for c in qs:
            for sec in (c.sections or []):
                section = dict(sec)
                section['lessons'] = [_lesson_payload(request, c, lesson) for lesson in (sec.get('lessons') or [])]
                results.append(section)
        results.sort(key=lambda s: (s.get('sort_order') or 0, s.get('id') or 0))
        return Response(results)

    def retrieve(self, request, pk=None):
        courses = Course.objects.all().only('id', 'sections', 'access_type', 'approval_status')
        if not is_staff_or_admin_user(request.user):
            courses = courses.filter(approval_status="approved")
        for c in courses:
            for sec in (c.sections or []):
                if str(sec.get('id')) == str(pk):
                    section = dict(sec)
                    section['lessons'] = [_lesson_payload(request, c, lesson) for lesson in (sec.get('lessons') or [])]
                    return Response(section)
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)


class CourseLessonViewSet(viewsets.ViewSet):
    permission_classes = [IsStaffOrAdminOrReadOnly]
    permission_map = {
        'POST': 'course.update',
        'PUT': 'course.update',
        'PATCH': 'course.update',
        'DELETE': 'course.update',
    }

    def _validate_staff_course_scope(self, course):
        user = self.request.user
        if is_admin_user(user):
            return
        if not is_staff_or_admin_user(user):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Only authorized Staff or Admin users can manage lessons.")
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
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Staff can manage lessons only for courses assigned to them.")

    def list(self, request):
        section_param = request.query_params.get('section') or request.query_params.get('section_id')
        course_param = request.query_params.get('course') or request.query_params.get('course_id')
        lesson_type = request.query_params.get('lesson_type')

        qs = Course.objects.all().order_by('id')
        if not is_staff_or_admin_user(request.user):
            qs = qs.filter(approval_status="approved")
        if course_param and course_param.isdigit():
            qs = qs.filter(id=int(course_param))

        results = []
        for c in qs:
            for sec in (c.sections or []):
                if section_param and section_param.isdigit() and str(sec.get('id')) != str(section_param):
                    continue
                for les in (sec.get('lessons') or []):
                    if lesson_type and les.get('lesson_type') != lesson_type:
                        continue
                    results.append(_lesson_payload(request, c, les))
        results.sort(key=lambda l: (l.get('sort_order') or 0, l.get('id') or 0))
        return Response(results)

    def retrieve(self, request, pk=None):
        courses = Course.objects.all().only('id', 'sections', 'access_type', 'approval_status')
        if not is_staff_or_admin_user(request.user):
            courses = courses.filter(approval_status="approved")
        for c in courses:
            _, les = c.find_lesson(pk)
            if les:
                return Response(_lesson_payload(request, c, les))
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    def create(self, request):
        section_id = request.data.get('section') or request.data.get('section_id')
        title = (request.data.get('title') or '').strip()
        if not section_id or not title:
            return Response({'detail': 'section and title are required.'}, status=status.HTTP_400_BAD_REQUEST)

        now_iso = timezone.now().isoformat()
        max_les_id = 0
        for sec_list in Course.objects.values_list('sections', flat=True):
            for s in (sec_list or []):
                for l in (s.get('lessons') or []):
                    max_les_id = max(max_les_id, int(l.get('id') or 0))

        for c in Course.objects.all():
            sections = list(c.sections or [])
            for sec in sections:
                if str(sec.get('id')) == str(section_id):
                    self._validate_staff_course_scope(c)
                    lessons = list(sec.get('lessons') or [])
                    new_les = {
                        'id': max_les_id + 1,
                        'section_id': sec.get('id'),
                        'title': title,
                        'description': request.data.get('description') or None,
                        'lesson_type': request.data.get('lesson_type', 'video'),
                        'video_url': request.data.get('video_url') or None,
                        'content': request.data.get('content') or None,
                        'attachment_url': request.data.get('attachment_url') or None,
                        'resources': request.data.get('resources') or [],
                        'duration_seconds': int(request.data.get('duration_seconds') or 0),
                        'sort_order': int(request.data.get('sort_order') or (len(lessons) + 1)),
                        'is_preview': bool(request.data.get('is_preview', False)),
                        'is_downloadable': bool(request.data.get('is_downloadable', False)),
                        'is_published': bool(request.data.get('is_published', True)),
                        'created_at': now_iso,
                        'updated_at': now_iso,
                    }
                    lessons.append(new_les)
                    sec['lessons'] = lessons
                    c.sections = sections
                    c.save(update_fields=['sections'])
                    return Response(new_les, status=status.HTTP_201_CREATED)
        return Response({'detail': 'Section not found.'}, status=status.HTTP_404_NOT_FOUND)


class FileUploadView(APIView):
    permission_classes = [IsStaffOrAdmin]
    required_permission = 'course.update'
    parser_classes = [MultiPartParser, FormParser]

    ALLOWED_EXTENSIONS = {
        'videos': {'.mp4', '.webm', '.ogg', '.mov', '.mkv', '.avi', '.m4v'},
        'pdfs': {'.pdf'},
        'presentations': {'.ppt', '.pptx', '.pps', '.odp', '.key'},
        'images': {'.jpg', '.jpeg', '.png', '.webp', '.gif'},
        'archives': {'.zip', '.rar', '.tar', '.gz', '.7z'},
        'documents': {'.doc', '.docx', '.xls', '.xlsx', '.csv', '.txt', '.md', '.rtf'},
    }
    MAX_MEDIA_BYTES = 100 * 1024 * 1024
    MAX_DOC_BYTES = 25 * 1024 * 1024

    def post(self, request, *args, **kwargs):
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({'error': 'No file was provided under the "file" field.'}, status=status.HTTP_400_BAD_REQUEST)

        ext = os.path.splitext(file_obj.name)[1].lower()
        folder = None
        file_type = 'file'

        if ext in self.ALLOWED_EXTENSIONS['videos']:
            folder = 'videos'
            file_type = 'video'
        elif ext in self.ALLOWED_EXTENSIONS['pdfs']:
            folder = 'pdfs'
            file_type = 'pdf'
        elif ext in self.ALLOWED_EXTENSIONS['presentations']:
            folder = 'presentations'
            file_type = 'ppt'
        elif ext in self.ALLOWED_EXTENSIONS['images']:
            folder = 'images'
            file_type = 'image'
        elif ext in self.ALLOWED_EXTENSIONS['archives']:
            folder = 'archives'
            file_type = 'zip'
        elif ext in self.ALLOWED_EXTENSIONS['documents']:
            folder = 'documents'
            file_type = 'file'
        else:
            return Response(
                {'error': f'Unsupported file extension "{ext or "none"}".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        max_bytes = self.MAX_MEDIA_BYTES if folder in ('videos', 'archives') else self.MAX_DOC_BYTES
        if file_obj.size and file_obj.size > max_bytes:
            max_mb = max_bytes // (1024 * 1024)
            return Response(
                {'error': f'File size exceeds the {max_mb} MB limit for {folder}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        clean_name = os.path.splitext(file_obj.name)[0].replace(' ', '_')
        clean_name = "".join(c for c in clean_name if c.isalnum() or c in ('_', '-'))[:40] or 'file'
        unique_name = f"{clean_name}_{uuid.uuid4().hex[:8]}{ext}"
        relative_path = os.path.join('uploads', folder, unique_name).replace('\\', '/')

        saved_path = default_storage.save(relative_path, file_obj)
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


__all__ = ['CourseSectionViewSet', 'CourseLessonViewSet', 'FileUploadView']
