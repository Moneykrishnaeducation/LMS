from rest_framework import serializers
from django.db import models, transaction
from django.utils.text import slugify
from django.contrib.auth import get_user_model
from .models import Course, CourseCategory, CourseWishlist
from apps.lessons.models import CourseSection, CourseLesson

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


class SimpleLessonSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = CourseLesson
        fields = [
            'id', 'title', 'description', 'lesson_type', 'duration_seconds', 
            'sort_order', 'is_preview', 'is_downloadable', 'is_published', 
            'video_url', 'content', 'attachment_url', 'created_at', 'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at']


class SimpleSectionSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False, allow_null=True)
    lessons = SimpleLessonSerializer(many=True, required=False)

    class Meta:
        model = CourseSection
        fields = ['id', 'title', 'description', 'sort_order', 'is_published', 'lessons']


class CourseSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    category = CourseCategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=CourseCategory.objects.all(), 
        source='category', 
        write_only=True, 
        required=False, 
        allow_null=True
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

    def get_updated_by_name(self, obj):
        updater = getattr(obj, 'updated_by', None)
        if not updater and hasattr(obj, 'id'):
            from apps.audit_logs.models import AuditLog
            last_log = AuditLog.objects.filter(module='courses', object_type='Course', object_id=str(obj.id), user__isnull=False).order_by('-created_at').first()
            if last_log and last_log.user:
                updater = last_log.user
        if not updater:
            updater = obj.instructor
        if updater:
            name = f"{getattr(updater, 'first_name', '')} {getattr(updater, 'last_name', '')}".strip()
            return name or updater.username or updater.email
        return 'Staff Member'

    def get_updated_by_email(self, obj):
        updater = getattr(obj, 'updated_by', None)
        if not updater and hasattr(obj, 'id'):
            from apps.audit_logs.models import AuditLog
            last_log = AuditLog.objects.filter(module='courses', object_type='Course', object_id=str(obj.id), user__isnull=False).order_by('-created_at').first()
            if last_log and last_log.user:
                updater = last_log.user
        if not updater:
            updater = obj.instructor
        if updater:
            return updater.email
        return None

    def get_updated_by_avatar(self, obj):
        updater = getattr(obj, 'updated_by', None)
        if not updater and hasattr(obj, 'id'):
            from apps.audit_logs.models import AuditLog
            last_log = AuditLog.objects.filter(module='courses', object_type='Course', object_id=str(obj.id), user__isnull=False).order_by('-created_at').first()
            if last_log and last_log.user:
                updater = last_log.user
        if not updater:
            updater = obj.instructor
        if updater:
            return getattr(updater, 'profile_image', None) or None
        return None

    def get_instructor_avatar(self, obj):
        if obj.instructor:
            return getattr(obj.instructor, 'profile_image', None) or None
        return None

    def get_instructor_title(self, obj):
        if obj.instructor:
            profile = getattr(obj.instructor, 'instructor_profile', None)
            if profile and profile.specialization:
                return profile.specialization
        return None

    def get_rating(self, obj):
        if hasattr(obj, 'reviews'):
            avg = obj.reviews.filter(is_approved=True).aggregate(models.Avg('rating'))['rating__avg']
            if avg is not None:
                return round(float(avg), 1)
        return 0.0

    def get_reviews_count(self, obj):
        if hasattr(obj, 'reviews'):
            return obj.reviews.filter(is_approved=True).count()
        return 0

    def get_students_count(self, obj):
        if hasattr(obj, 'enrollments'):
            return obj.enrollments.count()
        return 0

    def _sync_sections_and_lessons(self, course, sections_data):
        if sections_data is None:
            return

        existing_sections = {s.id: s for s in course.sections.all()}
        retained_section_ids = set()
        total_duration_sec = 0

        for s_idx, sec_dict in enumerate(sections_data):
            sec_id = sec_dict.get('id')
            sec_title = sec_dict.get('title') or f"Module {s_idx + 1}"
            sec_desc = sec_dict.get('description', '')
            sec_order = sec_dict.get('sort_order', s_idx + 1)
            sec_pub = bool(sec_dict.get('is_published', True))
            lessons_dict_list = sec_dict.get('lessons', [])

            # Check if this section already exists in DB for this course
            section = None
            if sec_id and isinstance(sec_id, int) and sec_id in existing_sections:
                section = existing_sections[sec_id]
                section.title = sec_title
                section.description = sec_desc
                section.sort_order = sec_order
                section.is_published = sec_pub
                section.save()
            else:
                section = CourseSection.objects.create(
                    course=course,
                    title=sec_title,
                    description=sec_desc,
                    sort_order=sec_order,
                    is_published=sec_pub
                )
            retained_section_ids.add(section.id)

            existing_lessons = {l.id: l for l in section.lessons.all()}
            retained_lesson_ids = set()

            for l_idx, les_dict in enumerate(lessons_dict_list):
                les_id = les_dict.get('id')
                les_title = les_dict.get('title') or f"Lesson {l_idx + 1}"
                les_desc = les_dict.get('description', '') or None
                les_type = les_dict.get('lesson_type', 'video')
                les_video = les_dict.get('video_url', '') or None
                les_content = les_dict.get('content', '') or None
                les_attach = les_dict.get('attachment_url', '') or None
                les_duration = int(les_dict.get('duration_seconds') or 0)
                les_order = les_dict.get('sort_order', l_idx + 1)
                les_preview = bool(les_dict.get('is_preview', False))
                les_downloadable = bool(les_dict.get('is_downloadable', False))
                les_pub = bool(les_dict.get('is_published', True))

                total_duration_sec += les_duration

                if les_id and isinstance(les_id, int) and les_id in existing_lessons:
                    lesson = existing_lessons[les_id]
                    lesson.title = les_title
                    lesson.description = les_desc
                    lesson.lesson_type = les_type
                    lesson.video_url = les_video
                    lesson.content = les_content
                    lesson.attachment_url = les_attach
                    lesson.duration_seconds = les_duration
                    lesson.sort_order = les_order
                    lesson.is_preview = les_preview
                    lesson.is_downloadable = les_downloadable
                    lesson.is_published = les_pub
                    lesson.save()
                else:
                    lesson = CourseLesson.objects.create(
                        section=section,
                        title=les_title,
                        description=les_desc,
                        lesson_type=les_type,
                        video_url=les_video,
                        content=les_content,
                        attachment_url=les_attach,
                        duration_seconds=les_duration,
                        sort_order=les_order,
                        is_preview=les_preview,
                        is_downloadable=les_downloadable,
                        is_published=les_pub
                    )
                retained_lesson_ids.add(lesson.id)

            # Delete lessons that were removed
            for l_id, l_obj in existing_lessons.items():
                if l_id not in retained_lesson_ids:
                    l_obj.delete()

        # Delete sections that were removed
        for s_id, s_obj in existing_sections.items():
            if s_id not in retained_section_ids:
                s_obj.delete()

        # Update course duration_minutes if lessons have durations
        if total_duration_sec > 0:
            course.duration_minutes = max(1, round(total_duration_sec / 60))
            course.save(update_fields=['duration_minutes'])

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

        # Ensure slug exists
        if not validated_data.get('slug'):
            base_slug = slugify(validated_data.get('title', 'course'))
            slug = base_slug
            counter = 1
            while Course.objects.filter(slug=slug).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            validated_data['slug'] = slug

        # Ensure instructor is set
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


class CourseWishlistSerializer(serializers.ModelSerializer):
    course = CourseSerializer(read_only=True)
    course_id = serializers.PrimaryKeyRelatedField(
        queryset=Course.objects.all(),
        source='course',
        write_only=True
    )

    class Meta:
        model = CourseWishlist
        fields = ['id', 'user', 'course', 'course_id', 'created_at']
        read_only_fields = ['id', 'user', 'created_at']


__all__ = ['CourseCategorySerializer', 'SimpleLessonSerializer', 'SimpleSectionSerializer', 'CourseSerializer', 'CourseWishlistSerializer']
