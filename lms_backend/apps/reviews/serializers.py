from rest_framework import serializers
from .models import CourseReview
from . import models
import inspect
import sys

class CourseReviewSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    student_avatar = serializers.SerializerMethodField()
    course_title = serializers.CharField(source='course.title', read_only=True)
    course_category = serializers.CharField(source='course.category.name', read_only=True, default='Engineering')

    def get_student_name(self, obj):
        if obj.student:
            full = obj.student.get_full_name()
            if full and full.strip():
                return full.strip()
            return obj.student.first_name or obj.student.username
        return 'Verified Scholar'

    def get_student_avatar(self, obj):
        if obj.student and obj.student.profile_image:
            return obj.student.profile_image
        return None

    class Meta:
        model = CourseReview
        fields = [
            'id', 'course', 'course_title', 'course_category',
            'student', 'student_name', 'student_avatar',
            'rating', 'review_title', 'review_text',
            'is_approved', 'created_at', 'updated_at'
        ]
        read_only_fields = ['student', 'is_approved', 'created_at', 'updated_at']

# Dynamically export ModelSerializers for other models in the app
__all__ = ['CourseReviewSerializer']

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract:
        serializer_name = f"{name}Serializer"
        if serializer_name not in globals():
            meta_cls = type('Meta', (), {'model': obj, 'fields': '__all__'})
            ser_cls = type(serializer_name, (serializers.ModelSerializer,), {'Meta': meta_cls})
            setattr(sys.modules[__name__], serializer_name, ser_cls)
            __all__.append(serializer_name)
