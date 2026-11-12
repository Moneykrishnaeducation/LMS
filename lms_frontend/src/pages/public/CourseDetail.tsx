import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Star, 
  Clock, 
  Users, 
  Award, 
  CheckCircle2, 
  Play, 
  FileText, 
  ShieldCheck, 
  ArrowRight, 
  Share2, 
  BookOpen,
  Calendar
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, Enrollment } from '../../types';
import { CurriculumAccordion } from '../../components/course/CurriculumAccordion';
import { useAuth } from '../../context/AuthContext';

export const CourseDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      try {
        const found = await api.getCourseById(id);
        setCourse(found);

        const enrollments = await api.getEnrollments();
        const myEnr = enrollments.find(e => e.course_id === Number(id) || e.course.slug === id);
        if (myEnr) {
          setEnrollment(myEnr);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const handleEnroll = async () => {
    if (!course) return;
    setEnrolling(true);
    try {
      const newEnr = await api.enroll(course.id);
      setEnrollment(newEnr);
      const firstLessonId = course.sections?.[0]?.lessons?.[0]?.id || 1;
      navigate(`/learn/${course.id}/lesson/${firstLessonId}`);
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 animate-pulse space-y-6">
        <div className="h-8 bg-slate-200 rounded w-1/3"></div>
        <div className="h-4 bg-slate-200 rounded w-2/3"></div>
        <div className="h-64 bg-slate-200 rounded-2xl"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-2xl font-bold text-slate-800">Course Not Found</h2>
        <p className="text-sm text-slate-500">The requested course could not be located.</p>
        <Link to="/courses" className="inline-block px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const firstLessonId = course.sections?.[0]?.lessons?.[0]?.id || 1;

  return (
    <div className="pb-20">
      {/* Dark Hero Banner */}
      <div className="bg-slate-900 text-white py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">
            
            {/* Left 2 Cols: Course Info */}
            <div className="lg:col-span-2 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                {course.category && (
                  <span className="px-3 py-1 text-xs font-bold rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    {course.category.name}
                  </span>
                )}
                <span className="px-3 py-1 text-xs font-bold rounded-full bg-slate-800 text-slate-300 uppercase tracking-wider">
                  {course.course_level}
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                {course.title}
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">
                {course.subtitle || course.description}
              </p>

              {/* Meta metrics */}
              <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                  <Star className="w-4 h-4 fill-amber-400" />
                  <span>{course.rating.toFixed(1)}</span>
                  <span className="text-slate-400 font-normal">({course.reviews_count} ratings)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-slate-400" />
                  <span>{course.students_count.toLocaleString()} students enrolled</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span>{Math.round(course.duration_minutes / 60)} hours on-demand video</span>
                </div>
              </div>

              {/* Instructor badge */}
              <div className="flex items-center gap-3 pt-2">
                {course.instructor_avatar && (
                  <img
                    src={course.instructor_avatar}
                    alt={course.instructor_name}
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-indigo-500/40"
                  />
                )}
                <div>
                  <p className="text-xs text-slate-400">Taught by</p>
                  <p className="text-xs font-bold text-white">{course.instructor_name}</p>
                </div>
              </div>
            </div>

            {/* Right Column: Floating Pricing & Enroll Card */}
            <div className="lg:col-span-1">
              <div className="bg-white text-slate-900 rounded-3xl p-6 border border-slate-200 shadow-2xl space-y-6">
                {/* Thumbnail / Video Preview */}
                <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 group">
                  <img
                    src={course.thumbnail}
                    alt={course.title}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-white/90 text-indigo-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      <Play className="w-5 h-5 fill-indigo-600 ml-0.5" />
                    </div>
                  </div>
                  <span className="absolute bottom-2 right-2 text-[10px] font-semibold bg-black/70 text-white px-2 py-0.5 rounded-md">
                    Preview Course
                  </span>
                </div>

                {/* Price */}
                <div>
                  {course.discount_price ? (
                    <div className="flex items-baseline gap-3">
                      <span className="text-3xl font-black text-slate-900">
                        ${course.discount_price}
                      </span>
                      <span className="text-base text-slate-400 line-through font-medium">
                        ${course.price}
                      </span>
                      <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                        Save {Math.round(((course.price - course.discount_price) / course.price) * 100)}%
                      </span>
                    </div>
                  ) : (
                    <span className="text-3xl font-black text-slate-900">
                      ${course.price}
                    </span>
                  )}
                </div>

                {/* Main Action Button */}
                {enrollment ? (
                  <Link
                    to={`/learn/${course.id}/lesson/${firstLessonId}`}
                    className="w-full py-3.5 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5"
                  >
                    <span>Continue to Classroom</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <button
                    onClick={handleEnroll}
                    disabled={enrolling}
                    className="w-full py-3.5 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5 disabled:opacity-50"
                  >
                    {enrolling ? 'Enrolling...' : 'Enroll Now — Instant Access'}
                  </button>
                )}

                {/* Course Inclusions Checklist */}
                <div className="space-y-3 pt-4 border-t border-slate-100 text-xs text-slate-600 font-medium">
                  <p className="font-bold text-slate-900 text-xs uppercase tracking-wider">This course includes:</p>
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>{Math.round(course.duration_minutes / 60)} hours on-demand video</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Downloadable blueprints and code assets</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Award className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Certificate of completion on passing</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>30-Day Money-Back Guarantee</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Tabs & Curriculum */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-10">
            
            {/* What you'll learn */}
            {course.what_you_will_learn && course.what_you_will_learn.length > 0 && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
                <h3 className="text-lg font-bold text-slate-900">What You Will Learn</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {course.what_you_will_learn.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Curriculum Accordion */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">Course Curriculum</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {course.sections?.length || 0} sections • {course.sections?.reduce((sum, s) => sum + s.lessons.length, 0) || 0} lectures
                  </p>
                </div>
              </div>

              {course.sections && course.sections.length > 0 ? (
                <CurriculumAccordion
                  sections={course.sections}
                  isEnrolled={!!enrollment}
                  onSelectLesson={(lesson) => {
                    navigate(`/learn/${course.id}/lesson/${lesson.id}`);
                  }}
                />
              ) : (
                <p className="text-xs text-slate-500 italic">No syllabus sections published yet.</p>
              )}
            </div>

            {/* Requirements */}
            {course.requirements && course.requirements.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-lg font-bold text-slate-900">Requirements</h3>
                <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-600">
                  {course.requirements.map((req, i) => (
                    <li key={i}>{req}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Instructor spotlight card */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
              <h3 className="text-lg font-bold text-slate-900">Instructor</h3>
              <div className="flex items-start gap-4">
                {course.instructor_avatar && (
                  <img
                    src={course.instructor_avatar}
                    alt={course.instructor_name}
                    className="w-16 h-16 rounded-2xl object-cover ring-2 ring-indigo-100"
                  />
                )}
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-900 text-sm">{course.instructor_name}</h4>
                  <p className="text-xs text-indigo-600 font-medium">{course.instructor_title}</p>
                  <p className="text-xs text-slate-500 leading-relaxed pt-1">
                    Passionate software architect who has trained thousands of developers worldwide on cloud engineering, distributed architectures, and modern web application development.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
