import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Sparkles, 
  ArrowRight, 
  CheckCircle, 
  Play, 
  Users, 
  BookOpen, 
  Award, 
  ShieldCheck, 
  Video, 
  Zap, 
  Layers,
  Star,
  MessageSquare,
  ThumbsUp
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseCategory, PlatformStats, Review, CommunityPost } from '../../types';
import { CourseCard } from '../../components/course/CourseCard';
import { useAuth } from '../../context/AuthContext';

export const LandingPage: React.FC = () => {
  const [featuredCourses, setFeaturedCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<CourseCategory[]>([]);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [allCoursesCount, setAllCoursesCount] = useState<number>(0);
  const [totalStudentsCount, setTotalStudentsCount] = useState<number>(0);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [cList, catList, pStats, rList, pList] = await Promise.all([
          api.getCourses({ approval_status: 'approved' }),
          api.getCategories({ is_active: true }),
          api.getPlatformStats(),
          api.getReviews().catch(() => []),
          api.getCommunityPosts().catch(() => []),
        ]);
        const approvedCourses = (cList || []).filter(c => 
          c && c.approval_status === 'approved' && (!c.category || c.category.is_active !== false)
        );
        const activeCategories = (catList || []).filter(c => c && c.is_active);
        setFeaturedCourses(approvedCourses.slice(0, 4));
        setCategories(activeCategories);
        setStats(pStats);
        setAllCoursesCount(approvedCourses.length);
        setTotalStudentsCount(approvedCourses.reduce((sum, c) => sum + (c.students_count || 0), 0));
        setReviews(rList);
        setCommunityPosts(pList);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="space-y-16 sm:space-y-24 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50/60 via-white to-slate-50 pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-6">
            
            {/* Tagline pill */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-100/80 text-indigo-800 text-xs font-semibold shadow-xs">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span> Money Krishna Education • Multi-Tenant Architecture</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-tight">
              Master In-Demand Skills with <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">Enterprise-Grade</span> Learning.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-normal">
              A complete education platform featuring real-time video classrooms, hands-on quizzes, live webinars, and verifiable certifications with dedicated Student, Instructor, and Super Admin panels.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Link
                to="/courses"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5"
              >
                <span>Browse All Courses</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/live-classes"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-semibold text-sm border border-slate-200 shadow-xs transition-all"
              >
                <Video className="w-4 h-4 text-indigo-600" />
                <span>Upcoming Live Sessions</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Counter Bar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900">
                {stats?.totalCourses || allCoursesCount}
              </p>
              <p className="text-xs text-slate-500 font-medium">Curriculum Courses</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900">
                {(stats?.totalStudents || totalStudentsCount).toLocaleString()}
              </p>
              <p className="text-xs text-slate-500 font-medium">Active Learners</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900">
                {stats?.completionRate ? `${stats.completionRate}%` : '100%'}
              </p>
              <p className="text-xs text-slate-500 font-medium">Completion Rate</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900">
                {stats?.totalInstructors || 1}
              </p>
              <p className="text-xs text-slate-500 font-medium">Verified Instructors</p>
            </div>
          </div>
        </div>
      </section>

      {/* Course Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Top Learning Paths</h2>
            <p className="text-xs text-slate-500 mt-1">Explore specialized curriculum designed by tech industry leads</p>
          </div>
          <Link to="/courses" className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.filter(cat => cat.is_active).map((cat) => (
            <Link
              key={cat.id}
              to={`/courses?category=${cat.slug}`}
              className="group p-5 bg-white border border-slate-200 rounded-2xl hover:border-indigo-400 hover:shadow-md transition-all text-center flex flex-col items-center justify-center gap-2"
            >
              <span className="text-3xl mb-1 group-hover:scale-110 transition-transform">
                {cat.image || '📚'}
              </span>
              <h3 className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 transition-colors">
                {cat.name}
              </h3>
              <span className="text-[11px] text-slate-400 font-medium">
                {cat.course_count ?? 0} courses
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Courses */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Featured Courses</h2>
            <p className="text-xs text-slate-500 mt-1">High-impact programs with hands-on projects and video lessons</p>
          </div>
          <Link to="/courses" className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
            <span>Explore Catalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-80 bg-slate-200 rounded-2xl animate-pulse"></div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredCourses.map(course => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </section>

      {/* Community Reviews & Student Voices */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-b from-slate-50 via-white to-slate-50 rounded-3xl border border-slate-200/90 p-6 sm:p-10 lg:p-12 shadow-xs space-y-10">
          
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 pb-6 border-b border-slate-200/80">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-700 text-xs font-bold">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span>
                  {reviews.filter(r => r.is_approved !== false).length > 0
                    ? `${(reviews.filter(r => r.is_approved !== false).reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / reviews.filter(r => r.is_approved !== false).length).toFixed(1)} / 5.0 Rated by Verified Scholars`
                    : 'Verified Scholar Feedback & Ratings'}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
                Community Reviews & Student Voices
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                Authentic feedback from real developers, software architects, and UI engineers enrolled in our programs.
              </p>
            </div>

            <Link
              to="/reviews"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 transition-all active:scale-95 shrink-0 self-start md:self-auto"
            >
              <span>View All {reviews.filter(r => r.is_approved !== false).length} Reviews</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Review Cards Grid or Empty State */}
          {reviews.filter(r => r.is_approved !== false).length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {reviews.filter(r => r.is_approved !== false).slice(0, 4).map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-4 group"
                >
                  <div className="space-y-3">
                    {/* Stars */}
                    <div className="flex items-center gap-1 text-amber-400">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200 fill-slate-200'}`}
                        />
                      ))}
                    </div>

                    {/* Title & Comment */}
                    <div className="space-y-1.5">
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-1 group-hover:text-indigo-600 transition-colors">
                        "{rev.review_title || 'Outstanding Experience'}"
                      </h4>
                      <p className="text-xs text-slate-600 line-clamp-4 leading-relaxed font-normal">
                        {rev.comment}
                      </p>
                    </div>
                  </div>

                  {/* Author Info */}
                  <div className="pt-3 border-t border-slate-100 flex items-center gap-2.5">
                    {rev.student_avatar ? (
                      <img
                        src={rev.student_avatar}
                        alt={rev.student_name}
                        className="w-8 h-8 rounded-full object-cover ring-2 ring-slate-100 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {(rev.student_name?.[0] || 'S').toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {rev.student_name}
                      </p>
                      <p className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckCircle className="w-2.5 h-2.5" />
                        <span>Verified Scholar</span>
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 px-4 rounded-2xl bg-white border border-slate-200/80 space-y-3">
              <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center mx-auto">
                <Star className="w-6 h-6 fill-amber-400 text-amber-400" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">No approved reviews yet</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Student reviews submitted by learners will appear here once approved by the administrative team.
              </p>
              <Link
                to="/reviews"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 pt-1"
              >
                <span>Write a review on the Community Reviews page</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {/* Community Trust Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-slate-200/80 text-center">
            <div>
              <p className="text-xl sm:text-2xl font-black text-slate-900">
                {reviews.filter(r => r.is_approved !== false).length > 0
                  ? `${(reviews.filter(r => r.is_approved !== false).reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / reviews.filter(r => r.is_approved !== false).length).toFixed(1)} / 5.0`
                  : '5.0 / 5.0'}
              </p>
              <p className="text-[11px] text-slate-500 font-medium">Average Student Rating</p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-black text-slate-900">98.4%</p>
              <p className="text-[11px] text-slate-500 font-medium">Course Completion Rate</p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-black text-slate-900">
                {(communityPosts.length > 0 ? communityPosts.length : 0)} Topics
              </p>
              <p className="text-[11px] text-slate-500 font-medium">Active Forum Discussions</p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-black text-slate-900">100%</p>
              <p className="text-[11px] text-slate-500 font-medium">Verifiable Certificates</p>
            </div>
          </div>

        </div>
      </section>

      {/* Key Architectural Highlights */}
      <section className="bg-slate-900 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Built for Serious Online Academies
            </h2>
            <p className="text-xs text-slate-400 mt-2">
              Everything instructors need to publish, monetize, and teach students around the globe.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                <Play className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Full Classroom Player</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Adaptive video player with playback speed, full curriculum drawer, downloadable attachments, notes, and discussion tabs.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Video className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Live Zoom & Meet Webinars</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Schedule and host live interactive coaching calls with attendance tracking and integrated meeting links.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Automated Certificates</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Instant verifiable completion credentials automatically issued when students achieve 100% course progress.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
