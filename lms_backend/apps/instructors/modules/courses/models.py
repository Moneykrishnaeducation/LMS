from django.conf import settings
from django.db import models


class CourseCategory(models.Model):
    id = models.BigAutoField(primary_key=True)
    parent = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='subcategories')
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=180, unique=True)
    description = models.TextField(blank=True, null=True)
    image = models.CharField(max_length=500, blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'course_categories'
        verbose_name = 'Course Category'
        verbose_name_plural = 'Course Categories'

    def __str__(self):
        return self.name


class Course(models.Model):
    LEVEL_CHOICES = (
        ('beginner', 'Beginner'),
        ('intermediate', 'Intermediate'),
        ('advanced', 'Advanced'),
        ('all_levels', 'All Levels'),
    )
    ACCESS_CHOICES = (
        ('free', 'Free'),
        ('paid', 'Paid'),
        ('membership', 'Membership'),
    )
    STATUS_CHOICES = (
        ('draft', 'Draft'),
        ('pending', 'Pending'),
        ('published', 'Published'),
        ('rejected', 'Rejected'),
        ('archived', 'Archived'),
    )

    id = models.BigAutoField(primary_key=True)
    category = models.ForeignKey(CourseCategory, on_delete=models.SET_NULL, null=True, blank=True, related_name='courses')
    instructor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='courses_instructed')
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='courses_updated')
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    subtitle = models.CharField(max_length=500, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    thumbnail = models.CharField(max_length=500, blank=True, null=True)
    preview_video = models.CharField(max_length=500, blank=True, null=True)
    course_level = models.CharField(max_length=50, choices=LEVEL_CHOICES, default='beginner')
    language = models.CharField(max_length=50, default='English')
    duration_minutes = models.IntegerField(default=0)
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    discount_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    access_type = models.CharField(max_length=30, choices=ACCESS_CHOICES, default='paid')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='draft', db_index=True)
    approval_status = models.CharField(max_length=30, default='draft')
    sections = models.JSONField(default=list, blank=True)
    reviews = models.JSONField(default=list, blank=True)
    bookmarks = models.JSONField(default=list, blank=True)
    wishlist_user_ids = models.JSONField(default=list, blank=True)
    published_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'courses'
        verbose_name = 'Course'
        verbose_name_plural = 'Courses'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status'], name='idx_courses_status'),
            models.Index(fields=['category'], name='idx_courses_category'),
        ]

    def __str__(self):
        return self.title

    def iter_lessons(self):
        for sec in (self.sections or []):
            for les in (sec.get('lessons') or []):
                yield sec, les

    def find_lesson(self, lesson_id):
        for sec, les in self.iter_lessons():
            if str(les.get('id')) == str(lesson_id):
                return sec, les
        return None, None

    def total_lessons_count(self):
        return sum(len(sec.get('lessons') or []) for sec in (self.sections or []))
