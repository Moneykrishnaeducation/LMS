from rest_framework import serializers

from .models import CourseSection, CourseLesson, CourseResource


class CourseResourceSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseResource
        fields = '__all__'


class CourseLessonSerializer(serializers.ModelSerializer):
    resources = CourseResourceSerializer(many=True, read_only=True)

    class Meta:
        model = CourseLesson
        fields = '__all__'


class CourseSectionSerializer(serializers.ModelSerializer):
    lessons = CourseLessonSerializer(many=True, read_only=True)

    class Meta:
        model = CourseSection
        fields = '__all__'


__all__ = ['CourseResourceSerializer', 'CourseLessonSerializer', 'CourseSectionSerializer']
