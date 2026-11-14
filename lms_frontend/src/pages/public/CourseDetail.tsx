import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  Calendar,
  Lock,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, Enrollment } from '../../types';
import { CurriculumAccordion } from '../../components/course/CurriculumAccordion';
import { useAuth } from '../../context/AuthContext';

export const CourseDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const isLoggedIn = !!user || !!localStorage.getItem('zenler_access_token');

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      try {
        const found = await api.getCourseById(id);
        setCourse(found);

        if (isLoggedIn) {
          const enrollments = await api.getEnrollments();
          const myEnr = enrollments.find(e => e.course_id === Number(id) || e.course?.id === Number(id) || e.course?.slug === id);
          if (myEnr) {
            setEnrollment(myEnr);
          }
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, isLoggedIn]);

  const handleEnroll = async () => {
    if (!course) return;

    // If user is not logged in, prompt to Login or Register!
    if (!isLoggedIn) {
      setShowAuthModal(true);
      return;
    }

    setEnrolling(true);
    try {
      const newEnr = await api.enroll(course.id);
      setEnrollment(newEnr);
      const firstLessonId = course.sections?.[0]?.lessons?.[0]?.id || 1;
      navigate(`/learn/${course.id}/lesson/${firstLessonId}`);
    } catch (err) {
      console.error('Enrollment error:', err);
      alert('Enrollment failed. Please try again.');
    } finally {
      setEnrolling(false);
    }
  };

  // If redirected back from Login/Register with autoEnroll query parameter
  useEffect(() => {
    if (searchParams.get('autoEnroll') === 'true' && isLoggedIn && course && !enrollment && !enrolling) {
      handleEnroll();
    }
  }, [isLoggedIn, course, enrollment, searchParams]);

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
                
                {/* Thumbnail / Video Preview - Clickable only with login */}
                <div 
                  onClick={() => {
                    if (!isLoggedIn) {
                      setShowAuthModal(true);
                      return;
                    }
                    navigate(`/learn/${course.id}/lesson/${firstLessonId}`);
                  }}
                  className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 group cursor-pointer"
                  title={isLoggedIn ? 'Preview Course Videos' : 'Sign In to Watch Course Video'}
                >
                  <img
                    src={course.thumbnail}
                    alt={course.title}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-white/90 text-indigo-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      {isLoggedIn ? (
                        <Play className="w-5 h-5 fill-indigo-600 ml-0.5" />
                      ) : (
                        <Lock className="w-5 h-5 text-indigo-600" />
                      )}
                    </div>
                  </div>
                  <span className="absolute bottom-2 right-2 text-[10px] font-semibold bg-black/70 text-white px-2 py-0.5 rounded-md flex items-center gap-1">
                    {!isLoggedIn && <Lock className="w-2.5 h-2.5" />}
                    <span>Preview Course</span>
                  </span>
                </div>

                {/* Price Display */}
                <div>
                  {course.discount_price && course.price > 0 && course.price > course.discount_price ? (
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
                      {course.discount_price ? `$${course.discount_price}` : (course.price > 0 ? `$${course.price}` : 'Free')}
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
                    className="w-full py-3.5 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer"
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
                    if (!isLoggedIn) {
                      setShowAuthModal(true);
                      return;
                    }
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

      {/* Auth Gate Modal when user is not logged in */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 text-center space-y-5 animate-scaleUp relative">
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto border border-indigo-100 shadow-sm">
              <Lock className="w-8 h-8" />
            </div>
            
            <div className="space-y-1.5">
              <h3 className="text-xl font-black text-slate-900">
                Sign In to Access This Course
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                Please log in or create a student account to enroll in <strong className="text-slate-800">{course.title}</strong> and unlock the course videos.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <Link
                to={`/login?redirect=${encodeURIComponent(`/courses/${course.id}?autoEnroll=true`)}`}
                className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-200 transition-all cursor-pointer"
              >
                <span>Sign In (Login)</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              
              <Link
                to={`/register?redirect=${encodeURIComponent(`/courses/${course.id}?autoEnroll=true`)}`}
                className="w-full py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span>Create New Account (Register)</span>
              </Link>
            </div>

            <p className="text-[11px] text-slate-400 pt-1">
              After signing in or registering, you'll be automatically enrolled into the course.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
