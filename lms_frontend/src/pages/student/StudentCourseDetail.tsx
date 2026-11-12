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
  ArrowRight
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

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      try {
        const c = await api.getCourseById(id);
        setCourse(c);

        const enrollments = await api.getEnrollments();
        const enr = enrollments.find(e => e.course_id === Number(id) || e.course.slug === id);
        setEnrollment(enr || null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-1/3"></div>
        <div className="h-48 bg-slate-200 rounded-3xl"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200">
        <p className="text-sm text-slate-500">Course could not be loaded.</p>
        <Link to="/student/my-courses" className="text-xs text-indigo-600 font-bold mt-2 inline-block">
          Return to My Courses
        </Link>
      </div>
    );
  }

  const firstLessonId = course.sections?.[0]?.lessons?.[0]?.id || 1;
  const progress = enrollment?.progress_percentage ?? 0;

  return (
    <div className="space-y-8">
      {/* Back button */}
      <div>
        <Link
          to="/student/my-courses"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to My Courses</span>
        </Link>
      </div>

      {/* Hero Overview */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                {course.category?.name || 'Computer Science'}
              </span>
              <span className="text-xs font-semibold text-slate-400 capitalize">
                {course.course_level} Level
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {course.title}
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
              {course.subtitle || course.description}
            </p>

            {/* Progress bar */}
            <div className="pt-2 space-y-1.5 max-w-md">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-700">Course Progress</span>
                <span className="text-indigo-600">{progress}% Completed</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-indigo-600 rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-4">
              <Link
                to={`/student/learning/${firstLessonId}`}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 flex items-center gap-2 transition-all"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Resume Classroom Player</span>
              </Link>

              {progress >= 100 && (
                <Link
                  to="/student/certificates"
                  className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold text-xs flex items-center gap-2"
                >
                  <Award className="w-4 h-4 text-amber-600" />
                  <span>View Certificate</span>
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="aspect-video rounded-2xl overflow-hidden border border-slate-200 shadow-md">
              <img
                src={course.thumbnail}
                alt={course.title}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Curriculum Breakdown */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Course Syllabus & Lectures</h2>
        {course.sections && course.sections.length > 0 ? (
          <CurriculumAccordion
            sections={course.sections}
            isEnrolled={true}
            onSelectLesson={(lesson) => {
              navigate(`/student/learning/${lesson.id}`);
            }}
          />
        ) : (
          <p className="text-xs text-slate-500 italic">No syllabus published yet.</p>
        )}
      </div>
    </div>
  );
};
