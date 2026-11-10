from django.db import models


class MembershipPlan(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    billing_interval = models.CharField(max_length=30, default='month')
    billing_interval_count = models.IntegerField(default=1)
    trial_days = models.IntegerField(default=0)
    access_rules = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'membership_plans'
        verbose_name = 'Membership Plan'
        verbose_name_plural = 'Membership Plans'

    def __str__(self):
        return self.name


class MembershipCourse(models.Model):
    id = models.BigAutoField(primary_key=True)
    membership = models.ForeignKey(MembershipPlan, on_delete=models.CASCADE, related_name='membership_courses')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='course_memberships')

    class Meta:
        db_table = 'membership_courses'
        verbose_name = 'Membership Course'
        verbose_name_plural = 'Membership Courses'
        constraints = [
            models.UniqueConstraint(fields=['membership', 'course'], name='unique_membership_course')
        ]

    def __str__(self):
        return f"{self.membership.name} includes {self.course.title}"
