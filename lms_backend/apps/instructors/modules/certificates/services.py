import uuid
from django.utils import timezone
from .models import Certificate


def generate_certificate_for_enrollment(enrollment):
    """
    Issues a verified Certificate if student has completed the course
    (status == 'completed' or progress_percentage >= 100) and no certificate exists yet.
    """
    if not enrollment or not enrollment.student or not enrollment.course:
        return None

    # Check if student qualifies
    is_completed = (
        enrollment.status == 'completed' or 
        float(enrollment.progress_percentage or 0) >= 100
    )
    if not is_completed:
        return None

    # Check if certificate already exists
    existing = Certificate.objects.filter(
        student=enrollment.student,
        course=enrollment.course
    ).first()
    if existing:
        return existing

    # Generate unique certificate number & verification code
    student_id = enrollment.student.id
    course_id = enrollment.course.id
    short_uuid = uuid.uuid4().hex[:6].upper()
    cert_number = f"MKE-CERT-{course_id:04d}-{student_id:05d}-{short_uuid}"
    verif_code = f"VRF-{uuid.uuid4().hex[:10].upper()}"

    cert = Certificate.objects.create(
        student=enrollment.student,
        course=enrollment.course,
        template_name='Standard Enterprise Certificate Template',
        template_file='templates/cert_default.html',
        design_config={'font': 'Inter', 'accent': '#4F46E5'},
        certificate_number=cert_number,
        verification_code=verif_code,
        certificate_url=f"/certificates/verify/{verif_code}",
        status='pending',
        issued_at=enrollment.completed_at or timezone.now()
    )
    return cert


def auto_issue_eligible_certificates(student=None):
    """
    Scans completed enrollments and automatically issues certificates.
    If student is provided, only processes that student.
    """
    from apps.students.modules.enrollments.models import Enrollment
    from django.db.models import Q

    qs = Enrollment.objects.filter(
        Q(status='completed') | Q(progress_percentage__gte=100)
    ).select_related('student', 'course')

    if student:
        qs = qs.filter(student=student)

    issued = []
    for enr in qs:
        try:
            cert = generate_certificate_for_enrollment(enr)
            if cert:
                issued.append(cert)
        except Exception:
            continue
    return issued


def claim_certificate_for_course(student, course_id):
    """
    Explicitly claims / generates a certificate for a student in a course.
    Verifies if all lessons are finished or enrollment is completed.
    """
    from apps.students.modules.enrollments.models import Enrollment
    from apps.students.modules.learning_progress.models import LessonProgress

    enrollment = Enrollment.objects.select_related('course').filter(student=student, course_id=course_id).first()
    if not enrollment:
        return None, "No enrollment found for this course."

    # Check if existing certificate exists
    existing = Certificate.objects.filter(student=student, course_id=course_id).first()
    if existing:
        return existing, None

    # Check progress
    total_lessons = enrollment.course.total_lessons_count() if enrollment.course else 0
    completed_lessons = LessonProgress.objects.filter(
        student=student,
        course_id=course_id,
        is_completed=True
    ).count()

    is_complete = (
        enrollment.status == 'completed' or
        float(enrollment.progress_percentage or 0) >= 100 or
        (total_lessons > 0 and completed_lessons >= total_lessons)
    )

    if not is_complete:
        return None, "Course coursework is not yet 100% completed."

    enrollment.status = 'completed'
    enrollment.progress_percentage = 100.0
    if not enrollment.completed_at:
        enrollment.completed_at = timezone.now()
    enrollment.save()

    cert = generate_certificate_for_enrollment(enrollment)
    return cert, None
