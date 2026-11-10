from django.conf import settings
from django.db import models


class Assignment(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='assignments')
    lesson = models.ForeignKey('lessons.CourseLesson', on_delete=models.SET_NULL, null=True, blank=True, related_name='assignments')
    instructor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='created_assignments')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    total_marks = models.DecimalField(max_digits=8, decimal_places=2, default=100.00)
    passing_marks = models.DecimalField(max_digits=8, decimal_places=2, default=40.00)
    due_date = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=30, default='published')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'assignments'
        verbose_name = 'Assignment'
        verbose_name_plural = 'Assignments'

    def __str__(self):
        return f"{self.course.title} - {self.title}"


class AssignmentSubmission(models.Model):
    id = models.BigAutoField(primary_key=True)
    assignment = models.ForeignKey(Assignment, on_delete=models.CASCADE, related_name='submissions')
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='assignment_submissions')
    submission_text = models.TextField(blank=True, null=True)
    submitted_file = models.CharField(max_length=1000, blank=True, null=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    marks_obtained = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    feedback = models.TextField(blank=True, null=True)
    graded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='graded_assignments')
    graded_at = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=30, default='submitted')

    class Meta:
        db_table = 'assignment_submissions'
        verbose_name = 'Assignment Submission'
        verbose_name_plural = 'Assignment Submissions'

    def __str__(self):
        return f"Submission by {self.student.email} for {self.assignment.title}"


class AssignmentSubmissionFile(models.Model):
    id = models.BigAutoField(primary_key=True)
    submission = models.ForeignKey(AssignmentSubmission, on_delete=models.CASCADE, related_name='files')
    file_name = models.CharField(max_length=255)
    file_url = models.CharField(max_length=1000)
    file_size = models.BigIntegerField(default=0)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'assignment_submission_files'
        verbose_name = 'Assignment Submission File'
        verbose_name_plural = 'Assignment Submission Files'

    def __str__(self):
        return self.file_name
