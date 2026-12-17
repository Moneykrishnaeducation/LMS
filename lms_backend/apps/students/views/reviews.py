from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.instructors.models import Course
from apps.roles_permissions.roles_permissions__permissions import IsStaffOrAdmin, is_admin_user, is_account_manager_user, is_instructor_or_admin_user

User = get_user_model()


def _hydrate_review(review_dict, course, user_map):
    student_id = review_dict.get('student')
    student_obj = user_map.get(student_id)
    if student_obj:
        full = (student_obj.get_full_name() or '').strip()
        student_name = full or student_obj.first_name or student_obj.username
        student_avatar = student_obj.profile_image or None
    else:
        student_name = review_dict.get('student_name') or 'Verified Scholar'
        student_avatar = review_dict.get('student_avatar')

    return {
        'id': review_dict.get('id'),
        'course': course.id,
        'course_title': course.title,
        'course_category': course.category.name if course.category else 'Engineering',
        'student': student_id,
        'student_name': student_name,
        'student_avatar': student_avatar,
        'rating': review_dict.get('rating'),
        'review_title': review_dict.get('review_title'),
        'review_text': review_dict.get('review_text'),
        'is_approved': bool(review_dict.get('is_approved', False)),
        'created_at': review_dict.get('created_at'),
        'updated_at': review_dict.get('updated_at'),
    }


class CourseReviewViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_permissions(self):
        if self.action in ['approve', 'reject', 'destroy']:
            return [IsStaffOrAdmin()]
        return [permissions.IsAuthenticatedOrReadOnly()]

    def _collect_reviews(self, request):
        user = request.user
        is_admin_or_staff = is_account_manager_user(user)
        is_instructor = is_instructor_or_admin_user(user) and not is_admin_or_staff
        approved_param = request.query_params.get('is_approved')
        course_param = request.query_params.get('course') or request.query_params.get('course_id')

        qs = Course.objects.select_related('category').all()
        if course_param and str(course_param).isdigit():
            qs = qs.filter(id=int(course_param))
        if is_instructor:
            qs = qs.filter(instructor=user)

        courses = list(qs)
        student_ids = {
            r.get('student')
            for c in courses
            for r in (c.reviews or [])
            if r.get('student') is not None
        }
        user_map = {u.id: u for u in User.objects.filter(id__in=student_ids)}

        items = []
        for c in courses:
            for r in (c.reviews or []):
                is_app = bool(r.get('is_approved', False))
                if approved_param is not None:
                    if approved_param.lower() in ['true', '1'] and not is_app:
                        continue
                    if approved_param.lower() in ['false', '0'] and is_app:
                        continue
                elif not is_admin_or_staff:
                    if not (is_app or (user.is_authenticated and r.get('student') == user.id)):
                        continue
                items.append(_hydrate_review(r, c, user_map))
        items.sort(key=lambda x: x.get('created_at') or '', reverse=True)
        return items

    def list(self, request):
        return Response(self._collect_reviews(request))

    def create(self, request):
        if not request.user.is_authenticated:
            return Response({'detail': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)
        course_id = request.data.get('course') or request.data.get('course_id')
        if not course_id:
            return Response({'detail': 'course is required.'}, status=status.HTTP_400_BAD_REQUEST)
        course = Course.objects.select_related('category').filter(id=course_id).first()
        if not course:
            return Response({'detail': 'Course not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            rating = int(request.data.get('rating'))
            if rating < 1 or rating > 5:
                raise ValueError()
        except (TypeError, ValueError):
            return Response({'rating': ['Rating must be an integer between 1 and 5.']}, status=status.HTTP_400_BAD_REQUEST)

        now_iso = timezone.now().isoformat()
        reviews = list(course.reviews or [])
        existing_idx = next((idx for idx, r in enumerate(reviews) if r.get('student') == request.user.id), None)

        if existing_idx is not None:
            entry = dict(reviews[existing_idx])
            entry['rating'] = rating
            if 'review_title' in request.data:
                entry['review_title'] = request.data.get('review_title')
            if 'review_text' in request.data:
                entry['review_text'] = request.data.get('review_text')
            entry['is_approved'] = False
            entry['updated_at'] = now_iso
            reviews[existing_idx] = entry
            course.reviews = reviews
            course.save(update_fields=['reviews'])
            return Response(_hydrate_review(entry, course, {request.user.id: request.user}), status=status.HTTP_200_OK)

        max_id = 0
        for rev_list in Course.objects.values_list('reviews', flat=True):
            for r in (rev_list or []):
                max_id = max(max_id, int(r.get('id') or 0))

        entry = {
            'id': max_id + 1,
            'course': course.id,
            'student': request.user.id,
            'rating': rating,
            'review_title': request.data.get('review_title'),
            'review_text': request.data.get('review_text'),
            'is_approved': is_admin_user(request.user),
            'created_at': now_iso,
            'updated_at': now_iso,
        }
        reviews.append(entry)
        course.reviews = reviews
        course.save(update_fields=['reviews'])
        return Response(_hydrate_review(entry, course, {request.user.id: request.user}), status=status.HTTP_201_CREATED)

    def _find_review(self, pk):
        for c in Course.objects.select_related('category').all():
            reviews = list(c.reviews or [])
            for idx, r in enumerate(reviews):
                if str(r.get('id')) == str(pk):
                    return c, reviews, idx
        return None, None, None

    def destroy(self, request, pk=None):
        course, reviews, idx = self._find_review(pk)
        if course is None:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not is_account_manager_user(request.user) and course.instructor_id != request.user.id:
            return Response({'detail': 'You can only manage reviews for your own courses.'}, status=status.HTTP_403_FORBIDDEN)
        reviews.pop(idx)
        course.reviews = reviews
        course.save(update_fields=['reviews'])
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'], permission_classes=[IsStaffOrAdmin])
    def approve(self, request, pk=None):
        course, reviews, idx = self._find_review(pk)
        if course is None:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not is_account_manager_user(request.user) and course.instructor_id != request.user.id:
            return Response({'detail': 'You can only moderate reviews for your own courses.'}, status=status.HTTP_403_FORBIDDEN)
        reviews[idx]['is_approved'] = True
        reviews[idx]['updated_at'] = timezone.now().isoformat()
        course.reviews = reviews
        course.save(update_fields=['reviews'])
        user_map = {u.id: u for u in User.objects.filter(id=reviews[idx].get('student'))}
        return Response(_hydrate_review(reviews[idx], course, user_map), status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], permission_classes=[IsStaffOrAdmin])
    def reject(self, request, pk=None):
        course, reviews, idx = self._find_review(pk)
        if course is None:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not is_account_manager_user(request.user) and course.instructor_id != request.user.id:
            return Response({'detail': 'You can only moderate reviews for your own courses.'}, status=status.HTTP_403_FORBIDDEN)
        reviews[idx]['is_approved'] = False
        reviews[idx]['updated_at'] = timezone.now().isoformat()
        course.reviews = reviews
        course.save(update_fields=['reviews'])
        user_map = {u.id: u for u in User.objects.filter(id=reviews[idx].get('student'))}
        return Response(_hydrate_review(reviews[idx], course, user_map), status=status.HTTP_200_OK)


__all__ = ['CourseReviewViewSet']
