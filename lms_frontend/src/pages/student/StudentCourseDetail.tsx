import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Play, 
  CheckCircle2, 
  Clock, 
  Award, 
  FileText, 
  Users, 
  Star, 
  BookOpen,
  ArrowRight,
  PlusCircle,
  Sparkles
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, Enrollment } from '../../types';
import { CurriculumAccordion } from '../../components/course/CurriculumAccordion';

export const StudentCourseDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      if (!id) return;
      try {
        setLoading(true);
        // Fetch course and enrollment check concurrently
        const [c, enrollmentCheck] = await Promise.all([
          api.getCourseById(id),
          api.checkEnrollment(id)
        ]);

        if (isMounted) {
          setCourse(c);
          if (enrollmentCheck.is_enrolled && enrollmentCheck.enrollment) {
            setEnrollment(enrollmentCheck.enrollment);
          } else {
            // Fallback: check full enrollment list in case of slug vs id mismatch
            const allEnr = await api.getEnrollments();
            const matched = allEnr.find(
              (e) => e.course_id === Number(id) || e.course?.slug === id || e.course?.id === Number(id)
            );
            setEnrollment(matched || null);
          }
        }
      } catch (err: any) {
        console.error('Failed to load course details:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    load();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleEnroll = async () => {
    if (!course) return;
    try {
      setEnrolling(true);
      setEnrollError(null);
      const newEnr = await api.enroll(course.id);
      setEnrollment({
        ...newEnr,
        course: course,
        progress_percentage: Number(newEnr.progress_percentage) || 0
      });
    } catch (err: any) {
      setEnrollError(err?.response?.data?.detail || 'Failed to complete enrollment. Please try again.');
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-6 bg-slate-200 rounded-lg w-40" />
        <div className="h-64 bg-slate-200 rounded-3xl" />
        <div className="h-48 bg-slate-100 rounded-3xl" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
        <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">Course could not be loaded</h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          The course curriculum requested might have been moved or is currently unavailable.
        </p>
        <div className="pt-2">
          <Link
            to="/student/my-courses"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors"
          >
            <span>Return to My Courses</span>
          </Link>
        </div>
      </div>
    );
  }

  let firstLessonId = 1;
  if (course.sections) {
    for (const sec of course.sections) {
      if (sec.lessons && sec.lessons.length > 0) {
        firstLessonId = sec.lessons[0].id;
        break;
      }
    }
  }
  const isEnrolled = Boolean(enrollment);
  const progress = Math.round(enrollment?.progress_percentage ?? 0);

  return (
    <div className="space-y-8">
      {/* Back button */}
      <div>
        <Link
          to="/student/my-courses"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to My Courses</span>
        </Link>
      </div>

      {/* Hero Overview Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {course.category?.name && (
                <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                  {course.category.name}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold capitalize">
                {course.course_level ? course.course_level.replace(/_/g, ' ') : 'All Levels'}
              </span>
              {isEnrolled && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Enrolled</span>
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {course.title}
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
              {course.subtitle || course.description || 'Master this comprehensive training program and verify your skill achievements.'}
            </p>

            {/* Progress bar (when enrolled) */}
            {isEnrolled ? (
              <div className="pt-2 space-y-1.5 max-w-md">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700">Course Progress</span>
                  <span className="text-indigo-600">{progress}% Completed</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-indigo-600 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="pt-1">
                <span className="text-xs text-slate-500">
                  Join learners worldwide and earn verifiable certifications.
                </span>
              </div>
            )}

            {/* Primary Action Buttons */}
            <div className="pt-3 flex flex-wrap items-center gap-3">
              {isEnrolled ? (
                <>
                  <Link
                    to={`/learn/${course.id}/lesson/${firstLessonId}`}
                    className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 flex items-center gap-2 transition-all"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>Resume Classroom Player</span>
                  </Link>

                  {progress >= 100 && (
                    <Link
                      to="/student/certificates"
                      className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-800 font-bold text-xs flex items-center gap-2 transition-colors"
                    >
                      <Award className="w-4 h-4 text-amber-600" />
                      <span>View Certificate</span>
                    </Link>
                  )}
                </>
              ) : (
                <button
                  onClick={handleEnroll}
                  disabled={enrolling}
                  className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-indigo-200 flex items-center gap-2 transition-all"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{enrolling ? 'Enrolling...' : 'Enroll in Course'}</span>
                </button>
              )}

              {enrollError && (
                <p className="w-full text-xs text-rose-600 font-medium">{enrollError}</p>
              )}
            </div>
          </div>

          {/* Thumbnail preview */}
          <div className="lg:col-span-1">
            <div className="aspect-video rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-slate-100">
              <img
                src={course.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800'}
                alt={course.title}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Curriculum Breakdown */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Course Syllabus & Lectures</h2>
            <p className="text-xs text-slate-500">
              {course.sections?.length || 0} module{course.sections?.length !== 1 ? 's' : ''} available
            </p>
          </div>
        </div>

        {course.sections && course.sections.length > 0 ? (
          <CurriculumAccordion
            sections={course.sections}
            isEnrolled={isEnrolled}
            onSelectLesson={(lesson) => {
              if (isEnrolled) {
                navigate(`/learn/${course.id}/lesson/${lesson.id}`);
              } else if (lesson.is_preview) {
                navigate(`/courses/${course.id}`);
              }
            }}
          />
        ) : (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center">
            <p className="text-xs text-slate-500 italic">No syllabus published yet for this course.</p>
          </div>
        )}
      </div>
    </div>
  );
};
