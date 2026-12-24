from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers
from ..models import Course, CourseCategory

User = get_user_model()


class CourseCategorySerializer(serializers.ModelSerializer):
    course_count = serializers.SerializerMethodField()

    class Meta:
        model = CourseCategory
        fields = '__all__'

    def get_course_count(self, obj):
        if hasattr(obj, 'courses_count'):
            return obj.courses_count
        return obj.courses.count()


class SimpleLessonSerializer(serializers.Serializer):
    id = serializers.IntegerField(required=False, allow_null=True)
    title = serializers.CharField(required=False, allow_blank=True, default='')
    description = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    lesson_type = serializers.CharField(required=False, default='video')
    duration_seconds = serializers.IntegerField(required=False, default=0)
    sort_order = serializers.IntegerField(required=False, default=0)
    is_preview = serializers.BooleanField(required=False, default=False)
    is_downloadable = serializers.BooleanField(required=False, default=False)
    is_published = serializers.BooleanField(required=False, default=True)
    video_url = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    content = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    attachment_url = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    resources = serializers.ListField(required=False, default=list)
    created_at = serializers.CharField(required=False, allow_null=True)
    updated_at = serializers.CharField(required=False, allow_null=True)


class SimpleSectionSerializer(serializers.Serializer):
    id = serializers.IntegerField(required=False, allow_null=True)
    title = serializers.CharField(required=False, allow_blank=True, default='')
    description = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    sort_order = serializers.IntegerField(required=False, default=0)
    is_published = serializers.BooleanField(required=False, default=True)
    lessons = SimpleLessonSerializer(many=True, required=False)


class CourseSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    category = CourseCategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=CourseCategory.objects.all(),
        source='category',
        write_only=True,
        required=False,
        allow_null=True,
    )
    instructor_name = serializers.SerializerMethodField()
    instructor_email = serializers.SerializerMethodField()
    instructor_avatar = serializers.SerializerMethodField()
    instructor_title = serializers.SerializerMethodField()
    updated_by_name = serializers.SerializerMethodField()
    updated_by_email = serializers.SerializerMethodField()
    updated_by_avatar = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()
    students_count = serializers.SerializerMethodField()
    sections = SimpleSectionSerializer(many=True, required=False)

    class Meta:
        model = Course
        fields = '__all__'
        extra_kwargs = {
            'instructor': {'required': False},
            'updated_by': {'required': False},
            'slug': {'required': False},
        }

    def get_instructor_name(self, obj):
        if obj.instructor:
            full_name = f"{obj.instructor.first_name} {obj.instructor.last_name}".strip()
            return full_name or obj.instructor.username or obj.instructor.email
        return 'Course Instructor'

    def get_instructor_email(self, obj):
        if obj.instructor:
            return obj.instructor.email
        return None

    def _resolve_updater(self, obj):
        updater = getattr(obj, 'updated_by', None)
        if not updater and hasattr(obj, 'id'):
            from apps.admin.models import AuditLog
            last_log = (
                AuditLog.objects.filter(
                    module='courses',
                    object_type='Course',
                    object_id=str(obj.id),
                    user__isnull=False,
                )
                .order_by('-created_at')
                .first()
            )
            if last_log and last_log.user:
                updater = last_log.user
        return updater or obj.instructor

    def get_updated_by_name(self, obj):
        updater = self._resolve_updater(obj)
        if updater:
            name = f"{getattr(updater, 'first_name', '')} {getattr(updater, 'last_name', '')}".strip()
            return name or updater.username or updater.email
        return 'Staff Member'

    def get_updated_by_email(self, obj):
        updater = self._resolve_updater(obj)
        return updater.email if updater else None

    def get_updated_by_avatar(self, obj):
        updater = self._resolve_updater(obj)
        if updater:
            return getattr(updater, 'profile_image', None) or None
        return None

    def get_instructor_avatar(self, obj):
        if obj.instructor:
            return getattr(obj.instructor, 'profile_image', None) or None
        return None

    def get_instructor_title(self, obj):
        if obj.instructor:
            profile = getattr(obj.instructor, 'profile', None)
            if profile and getattr(profile, 'headline', None):
                return profile.headline
            staff_profile = getattr(obj.instructor, 'staff_profile', None)
            if staff_profile and getattr(staff_profile, 'designation', None):
                return staff_profile.designation
        return None

    def get_rating(self, obj):
        approved = [float(r.get('rating') or 0) for r in (obj.reviews or []) if r.get('is_approved')]
        if approved:
            return round(sum(approved) / len(approved), 1)
        return 0.0

    def get_reviews_count(self, obj):
        return sum(1 for r in (obj.reviews or []) if r.get('is_approved'))

    def get_students_count(self, obj):
        if hasattr(obj, 'enrollments'):
            return obj.enrollments.count()
        return 0


    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        from apps.roles_permissions.roles_permissions__permissions import is_staff_or_admin_user
        from apps.students.models import Enrollment

        staff_access = bool(user and user.is_authenticated and is_staff_or_admin_user(user))
        enrolled = bool(
            user and user.is_authenticated and Enrollment.objects.filter(
                student=user,
                course=instance,
                status__in=("active", "completed"),
            ).exists()
        )
        for section in data.get("sections") or []:
            for lesson in section.get("lessons") or []:
                allowed = staff_access or lesson.get("is_preview", False) or instance.access_type == "free" or enrolled
                lesson["is_locked"] = not allowed
                if not allowed:
                    lesson["video_url"] = None
                    lesson["attachment_url"] = None
                    lesson["resources"] = []
                    lesson["content"] = None
        return data

    def _allocate_ids(self):
        max_sec_id = 0
        max_les_id = 0
        for sec_list in Course.objects.values_list('sections', flat=True):
            for sec in (sec_list or []):
                try:
                    sid = int(sec.get('id') or 0)
                    if sid > max_sec_id:
                        max_sec_id = sid
                except (TypeError, ValueError):
                    pass
                for les in (sec.get('lessons') or []):
                    try:
                        lid = int(les.get('id') or 0)
                        if lid > max_les_id:
                            max_les_id = lid
                    except (TypeError, ValueError):
                        pass
        return max_sec_id, max_les_id

    def _sync_sections_and_lessons(self, course, sections_data):
        if sections_data is None:
            return

        now_iso = timezone.now().isoformat()
        existing_sections = {s.get('id'): s for s in (course.sections or []) if s.get('id') is not None}
        max_sec_id, max_les_id = self._allocate_ids()

        new_sections = []
        total_duration_sec = 0

        for s_idx, sec_dict in enumerate(sections_data):
            sec_id = sec_dict.get('id')
            if isinstance(sec_id, int) and sec_id in existing_sections:
                effective_sec_id = sec_id
                sec_created = existing_sections[sec_id].get('created_at') or now_iso
                existing_lessons = {
                    l.get('id'): l for l in (existing_sections[sec_id].get('lessons') or []) if l.get('id') is not None
                }
            else:
                max_sec_id += 1
                effective_sec_id = max_sec_id
                sec_created = now_iso
                existing_lessons = {}

            new_lessons = []
            for l_idx, les_dict in enumerate(sec_dict.get('lessons') or []):
                les_id = les_dict.get('id')
                if isinstance(les_id, int) and les_id in existing_lessons:
                    effective_les_id = les_id
                    les_created = existing_lessons[les_id].get('created_at') or now_iso
                    les_resources = les_dict.get('resources') if 'resources' in les_dict else existing_lessons[les_id].get('resources', [])
                else:
                    max_les_id += 1
                    effective_les_id = max_les_id
                    les_created = now_iso
                    les_resources = les_dict.get('resources') or []

                les_duration = int(les_dict.get('duration_seconds') or 0)
                total_duration_sec += les_duration

                new_lessons.append({
                    'id': effective_les_id,
                    'section_id': effective_sec_id,
                    'title': les_dict.get('title') or f"Lesson {l_idx + 1}",
                    'description': les_dict.get('description') or None,
                    'lesson_type': les_dict.get('lesson_type', 'video'),
                    'video_url': les_dict.get('video_url') or None,
                    'content': les_dict.get('content') or None,
                    'attachment_url': les_dict.get('attachment_url') or None,
                    'resources': les_resources,
                    'duration_seconds': les_duration,
                    'sort_order': les_dict.get('sort_order', l_idx + 1),
                    'is_preview': bool(les_dict.get('is_preview', False)),
                    'is_downloadable': bool(les_dict.get('is_downloadable', False)),
                    'is_published': bool(les_dict.get('is_published', True)),
                    'created_at': les_created,
                    'updated_at': now_iso,
                })

            new_sections.append({
                'id': effective_sec_id,
                'course_id': course.id,
                'title': sec_dict.get('title') or f"Module {s_idx + 1}",
                'description': sec_dict.get('description', ''),
                'sort_order': sec_dict.get('sort_order', s_idx + 1),
                'is_published': bool(sec_dict.get('is_published', True)),
                'created_at': sec_created,
                'updated_at': now_iso,
                'lessons': new_lessons,
            })

        course.sections = new_sections
        update_fields = ['sections']
        if total_duration_sec > 0:
            course.duration_minutes = max(1, round(total_duration_sec / 60))
            update_fields.append('duration_minutes')
        course.save(update_fields=update_fields)

    @transaction.atomic
    def update(self, instance, validated_data):
        sections_data = validated_data.pop('sections', None)
        if sections_data is None and 'sections' in self.initial_data:
            sections_data = self.initial_data.get('sections')

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if sections_data is not None:
            self._sync_sections_and_lessons(instance, sections_data)

        return instance

    @transaction.atomic
    def create(self, validated_data):
        sections_data = validated_data.pop('sections', None)
        if sections_data is None and 'sections' in self.initial_data:
            sections_data = self.initial_data.get('sections')

        if not validated_data.get('slug'):
            base_slug = slugify(validated_data.get('title', 'course'))
            slug = base_slug
            counter = 1
            while Course.objects.filter(slug=slug).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            validated_data['slug'] = slug

        if 'instructor' not in validated_data:
            request = self.context.get('request')
            if request and hasattr(request, 'user') and request.user.is_authenticated:
                validated_data['instructor'] = request.user
            else:
                default_instructor = User.objects.filter(is_staff=True).first() or User.objects.first()
                if default_instructor:
                    validated_data['instructor'] = default_instructor

        instance = Course.objects.create(**validated_data)

        if sections_data is not None:
            self._sync_sections_and_lessons(instance, sections_data)

        return instance


__all__ = [
    'CourseCategorySerializer',
    'SimpleLessonSerializer',
    'SimpleSectionSerializer',
    'CourseSerializer',
]
