from django.db import models


class CourseSection(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='sections')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    sort_order = models.IntegerField(default=0)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'course_sections'
        verbose_name = 'Course Section'
        verbose_name_plural = 'Course Sections'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f"{self.course.title} - Section: {self.title}"


class CourseLesson(models.Model):
    LESSON_TYPES = (
        ('video', 'Video'),
        ('text', 'Text'),
        ('pdf', 'PDF'),
        ('ppt', 'Presentation (PPT)'),
        ('audio', 'Audio'),
        ('quiz', 'Quiz'),
        ('live', 'Live'),
    )

    id = models.BigAutoField(primary_key=True)
    section = models.ForeignKey(CourseSection, on_delete=models.CASCADE, related_name='lessons')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    lesson_type = models.CharField(max_length=30, choices=LESSON_TYPES, default='video')
    video_url = models.CharField(max_length=1000, blank=True, null=True)
    content = models.TextField(blank=True, null=True)
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    duration_seconds = models.IntegerField(default=0)
    sort_order = models.IntegerField(default=0)
    is_preview = models.BooleanField(default=False)
    is_downloadable = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'course_lessons'
        verbose_name = 'Course Lesson'
        verbose_name_plural = 'Course Lessons'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f"{self.section.title} - Lesson: {self.title}"


class CourseResource(models.Model):
    id = models.BigAutoField(primary_key=True)
    lesson = models.ForeignKey(CourseLesson, on_delete=models.CASCADE, related_name='resources')
    title = models.CharField(max_length=255)
    file_url = models.CharField(max_length=1000)
    file_type = models.CharField(max_length=50, blank=True, null=True)
    file_size = models.BigIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'course_resources'
        verbose_name = 'Course Resource'
        verbose_name_plural = 'Course Resources'

    def __str__(self):
        return self.title
