"""
Email notifications for course enrollments.
"""

from __future__ import annotations

import logging
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone
from config.email_metrics import record_email_failed, record_email_sent

logger = logging.getLogger(__name__)


def send_course_enrollment_email(*, enrollment) -> tuple[bool, str | None]:
    """
    Send a course enrollment confirmation email with both plain-text and HTML parts.

    Returns (email_sent, error_message). Never raises on SMTP transport failures so
    enrollment creation in the database is not rolled back if the mail server is offline.
    """
    student = getattr(enrollment, 'student', None)
    course = getattr(enrollment, 'course', None)
    if not student or not getattr(student, 'email', None):
        return False, 'Enrolled student does not have an email address.'
    if not course:
        return False, 'Enrollment does not reference a valid course.'

    student_name = student.get_full_name() or student.username or student.email
    instructor = getattr(course, 'instructor', None)
    instructor_name = (
        (instructor.get_full_name() or instructor.username or instructor.email)
        if instructor
        else 'Course Instructor'
    )
    category = getattr(course, 'category', None)
    category_name = category.name if category else ''
    course_level = course.get_course_level_display() if hasattr(course, 'get_course_level_display') else str(getattr(course, 'course_level', 'Beginner')).replace('_', ' ').title()
    status_label = enrollment.get_status_display() if hasattr(enrollment, 'get_status_display') else str(getattr(enrollment, 'status', 'Active')).title()

    enrolled_dt = getattr(enrollment, 'enrolled_at', None) or timezone.now()
    enrolled_at_str = timezone.localtime(enrolled_dt).strftime('%b %d, %Y at %I:%M %p')

    frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')
    course_url = f'{frontend_url}/student/course/{course.id}'
    my_courses_url = f'{frontend_url}/student/my-courses'
    subject = f'Enrollment Confirmed: {course.title} - LMS Portal'

    category_line = f'Category    : {category_name}\n' if category_name else ''
    text_body = (
        f'Hello {student_name},\n\n'
        f'Congratulations! You have successfully enrolled in "{course.title}" on LMS Portal.\n\n'
        f'Course Details:\n'
        f'Course      : {course.title}\n'
        f'{category_line}'
        f'Instructor  : {instructor_name}\n'
        f'Level       : {course_level}\n'
        f'Enrolled On : {enrolled_at_str}\n'
        f'Status      : {status_label}\n\n'
        f'Start learning here: {course_url}\n'
        f'My Courses: {my_courses_url}\n'
    )

    html_body = render_to_string(
        'emails/course_enrollment.html',
        {
            'student_name': student_name,
            'student_email': student.email,
            'course_title': course.title,
            'category_name': category_name,
            'instructor_name': instructor_name,
            'course_level': course_level,
            'enrolled_at': enrolled_at_str,
            'status_label': status_label,
            'course_url': course_url,
            'my_courses_url': my_courses_url,
        },
    )

    try:
        message = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[student.email],
        )
        message.attach_alternative(html_body, 'text/html')
        message.send(fail_silently=False)
        record_email_sent(to=student.email, subject=subject)
        return True, None
    except Exception as exc:
        record_email_failed(to=student.email, subject=subject, error=str(exc))
        logger.warning(
            'Failed to send course enrollment email to %s for course %s: %s',
            student.email,
            course.id,
            exc,
        )
        return False, str(exc)
