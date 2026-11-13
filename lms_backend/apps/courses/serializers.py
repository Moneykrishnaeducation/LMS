from rest_framework import serializers
from django.db import models
from .models import Course, CourseCategory
from apps.lessons.models import CourseSection, CourseLesson


class CourseCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseCategory
        fields = '__all__'


class SimpleLessonSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseLesson
        fields = [
            'id', 'title', 'lesson_type', 'duration_seconds', 
            'sort_order', 'is_preview', 'video_url', 'content', 'attachment_url'
        ]


class SimpleSectionSerializer(serializers.ModelSerializer):
    lessons = SimpleLessonSerializer(many=True, read_only=True)

    class Meta:
        model = CourseSection
        fields = ['id', 'title', 'description', 'sort_order', 'lessons']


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
    instructor_avatar = serializers.SerializerMethodField()
    instructor_title = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()
    students_count = serializers.SerializerMethodField()
    sections = SimpleSectionSerializer(many=True, read_only=True)

    class Meta:
        model = Course
        fields = '__all__'

    def get_instructor_name(self, obj):
        if obj.instructor:
            full_name = f"{obj.instructor.first_name} {obj.instructor.last_name}".strip()
            return full_name or obj.instructor.username or obj.instructor.email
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


__all__ = ['CourseCategorySerializer', 'CourseSerializer']
