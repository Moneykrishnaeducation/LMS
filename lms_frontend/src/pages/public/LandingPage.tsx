import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle,
  Play,
  Users,
  Award,
  ShieldCheck,
  Video,
  Star,
  GraduationCap,
  ChevronRight,
  PlayCircle,
  MonitorPlay,
  Quote,
  Sparkles,
  Layers,
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseCategory, PlatformStats, Review, CommunityPost } from '../../types';
import { CourseCard } from '../../components/course/CourseCard';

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

  const activeCategories = categories.filter((cat) => cat.is_active);
  const approvedReviews = reviews.filter((r) => r.is_approved !== false);
  const avgRating =
    approvedReviews.length > 0
      ? (
          approvedReviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) /
          approvedReviews.length
        ).toFixed(1)
      : '5.0';

  return (
    <div className="space-y-16 sm:space-y-24">
      {/* Hero Section & Overlapping Stats Bar */}
      <div className="relative">
        <section className="relative overflow-hidden bg-gradient-to-br from-[#F1F6FF] via-[#F6F9FF] to-[#E9F1FE] pt-10 sm:pt-14 lg:pt-16 pb-16 sm:pb-24 lg:pb-20">
          {/* Decorative Background Waves & Dot Matrices */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {/* Soft Left Ribbon Waves */}
            <svg
              className="absolute inset-0 w-full h-full"
              viewBox="0 0 1440 680"
              fill="none"
              preserveAspectRatio="none"
            >
              <path
                d="M-40 160 C 260 110, 480 280, 820 220 C 1080 175, 1260 60, 1480 90 L 1480 -40 L -40 -40 Z"
                fill="#E6EFFD"
                fillOpacity="0.65"
              />
              <path
                d="M-60 440 C 180 320, 460 390, 740 480 C 980 560, 1220 430, 1480 300 L 1480 680 L -60 680 Z"
                fill="#DCE8FC"
                fillOpacity="0.45"
              />
              {/* Bottom-Right Soft Light-Blue Glow Wave */}
              <path
                d="M 860 680 C 1020 530, 1220 420, 1480 350 L 1480 680 Z"
                fill="#93BCFD"
                fillOpacity="0.45"
              />
              {/* Bottom-Right Rich Blue Rising Wave */}
              <path
                d="M 920 680 C 1090 560, 1260 480, 1480 415 L 1480 680 Z"
                fill="url(#heroBlueWave)"
              />
              <defs>
                <linearGradient id="heroBlueWave" x1="920" y1="680" x2="1480" y2="415" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#60A0FB" />
                  <stop offset="100%" stopColor="#3B82F6" />
                </linearGradient>
              </defs>
            </svg>

            {/* Subtle Campus Building Architectural Silhouette (Right Background) */}
            <svg
              className="hidden lg:block absolute right-0 bottom-8 w-[520px] h-[340px] text-[#B8CAE8] opacity-35"
              viewBox="0 0 520 340"
              fill="currentColor"
            >
              <rect x="70" y="130" width="380" height="210" rx="4" fillOpacity="0.28" />
              <polygon points="260,48 165,115 355,115" fillOpacity="0.32" />
              <rect x="242" y="25" width="36" height="28" rx="2" fillOpacity="0.25" />
              <rect x="175" y="115" width="170" height="16" fillOpacity="0.3" />
              <rect x="195" y="140" width="16" height="145" fillOpacity="0.35" />
              <rect x="232" y="140" width="16" height="145" fillOpacity="0.35" />
              <rect x="270" y="140" width="16" height="145" fillOpacity="0.35" />
              <rect x="308" y="140" width="16" height="145" fillOpacity="0.35" />
              <rect x="95" y="160" width="22" height="32" rx="2" fill="#F4F8FF" fillOpacity="0.7" />
              <rect x="130" y="160" width="22" height="32" rx="2" fill="#F4F8FF" fillOpacity="0.7" />
              <rect x="95" y="210" width="22" height="32" rx="2" fill="#F4F8FF" fillOpacity="0.7" />
              <rect x="130" y="210" width="22" height="32" rx="2" fill="#F4F8FF" fillOpacity="0.7" />
              <rect x="368" y="160" width="22" height="32" rx="2" fill="#F4F8FF" fillOpacity="0.7" />
              <rect x="403" y="160" width="22" height="32" rx="2" fill="#F4F8FF" fillOpacity="0.7" />
              <rect x="368" y="210" width="22" height="32" rx="2" fill="#F4F8FF" fillOpacity="0.7" />
              <rect x="403" y="210" width="22" height="32" rx="2" fill="#F4F8FF" fillOpacity="0.7" />
            </svg>

            {/* Upper-Left Dot Matrix Grid */}
            <svg className="hidden sm:block absolute left-3 top-6 w-24 h-16 text-[#9BBBF2] opacity-55" viewBox="0 0 96 64" fill="currentColor">
              {[0, 16, 32, 48, 64, 80].map((cx) =>
                [8, 24, 40, 56].map((cy) => (
                  <circle key={`ul-${cx}-${cy}`} cx={cx + 6} cy={cy} r="2.2" />
                ))
              )}
            </svg>

            {/* Lower-Left Dot Matrix Grid */}
            <svg className="hidden sm:block absolute left-4 bottom-24 w-28 h-20 text-[#9BBBF2] opacity-55" viewBox="0 0 112 80" fill="currentColor">
              {[0, 16, 32, 48, 64, 80, 96].map((cx) =>
                [8, 24, 40, 56, 72].map((cy) => (
                  <circle key={`ll-${cx}-${cy}`} cx={cx + 6} cy={cy} r="2.2" />
                ))
              )}
            </svg>

            {/* Right Dot Matrix Grid */}
            <svg className="hidden md:block absolute right-4 bottom-32 w-24 h-24 text-[#9BBBF2] opacity-65" viewBox="0 0 96 96" fill="currentColor">
              {[0, 16, 32, 48, 64, 80].map((cx) =>
                [8, 24, 40, 56, 72, 88].map((cy) => (
                  <circle key={`rr-${cx}-${cy}`} cx={cx + 6} cy={cy} r="2.2" />
                ))
              )}
            </svg>
          </div>

          {/* Main Hero Container */}
          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
              {/* Left Column */}
              <div className="lg:col-span-7 text-center lg:text-left space-y-6 pb-2 lg:pb-10">
                {/* Top Pill Badge */}
                <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/85 backdrop-blur-xs border border-[#D8E5FA] shadow-[0_4px_14px_rgba(37,99,235,0.08)] text-xs sm:text-[13px] font-semibold text-[#173366]">
                  <GraduationCap className="w-4 h-4 text-[#173366] shrink-0" />
                  <span>MoneyKrishna Education - Make Your Dream A Reality</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#D99416] shrink-0" />
                </div>

                {/* Display Headline */}
                <h1 className="text-3xl sm:text-5xl lg:text-[50px] font-extrabold text-[#0B1B3B] tracking-tight leading-[1.16]">
                  <span className="block">Master In-Demand Skills</span>
                  <span className="block">
                    with <span className="text-[#D49111]">Enterprise-Grade</span>
                  </span>
                  <span className="relative inline-block pb-2">
                    <span>Learning.</span>
                    <svg
                      className="absolute -bottom-1 left-0 w-full h-3.5 text-[#DFA122]"
                      viewBox="0 0 220 14"
                      fill="none"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 10.5 C 58 2.5, 145 1.5, 217 8.5"
                        stroke="currentColor"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </h1>

                {/* Description */}
                <p className="text-sm sm:text-[15.5px] text-[#475569] leading-relaxed max-w-xl mx-auto lg:mx-0">
                  A complete education platform featuring real-time video classrooms, hands-on quizzes, live webinars, and verifiable certifications with dedicated Student, Instructor, and Super Admin panels.
                </p>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-1">
                  <Link
                    to="/courses"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-gradient-to-r from-[#D5910D] to-[#E5A31A] hover:from-[#C08008] hover:to-[#D5910D] text-white font-semibold text-sm shadow-[0_10px_24px_rgba(213,145,13,0.3)] transition-all hover:-translate-y-0.5"
                  >
                    <PlayCircle className="w-4 h-4 fill-white text-[#D5910D] shrink-0" />
                    <span>Browse All Courses</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </Link>
                  <Link
                    to="/live-classes"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-white/85 hover:bg-white text-[#0B1B3B] font-semibold text-sm border border-[#B5CAE8] shadow-xs transition-all hover:-translate-y-0.5"
                  >
                    <PlayCircle className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>Learning Live Session</span>
                  </Link>
                </div>

                {/* Feature Highlights Row */}
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-y-2.5 gap-x-4 sm:gap-x-5 pt-2 text-[13px] font-medium text-[#1E293B]">
                  <div className="inline-flex items-center gap-2">
                    <MonitorPlay className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>Expert-Led Courses</span>
                  </div>
                  <span className="hidden sm:block h-4 w-px bg-[#CBD5E1]" aria-hidden="true" />
                  <div className="inline-flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#D99416] shrink-0" />
                    <span>Verified Certificates</span>
                  </div>
                  <span className="hidden sm:block h-4 w-px bg-[#CBD5E1]" aria-hidden="true" />
                  <div className="inline-flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>Dedicated Support</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Student Cutout + Golden Circle + Doodles */}
              <div className="lg:col-span-5 relative flex items-end justify-center pt-4 lg:pt-2 -mb-16 sm:-mb-24 lg:-mb-20">
                <div className="relative w-full max-w-[380px] sm:max-w-[420px] flex items-end justify-center min-h-[340px] sm:min-h-[410px]">
                  {/* Tilted Graduation Cap & Dashed Trail (Upper Left) */}
                  <div className="pointer-events-none absolute left-1 sm:left-0 top-10 sm:top-12 z-20" aria-hidden="true">
                    <svg className="w-24 h-24 text-[#0E244D]" viewBox="0 0 110 110" fill="none">
                      <g transform="rotate(-16 32 58)">
                        <polygon points="32,38 58,49 32,60 6,49" fill="#0E244D" />
                        <path d="M16 54 V66 C16 71 48 71 48 66 V54" fill="#18366B" />
                        <line x1="52" y1="51" x2="55" y2="68" stroke="#0E244D" strokeWidth="2.5" strokeLinecap="round" />
                        <circle cx="55" cy="70" r="2.5" fill="#D99416" />
                      </g>
                      <path
                        d="M 52 38 C 68 20, 86 12, 102 10"
                        stroke="#64748B"
                        strokeWidth="1.8"
                        strokeDasharray="4 4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>

                  {/* Stylized "Learn Grow Achieve" Calligraphic Lockup (Upper Right) */}
                  <div className="pointer-events-none absolute right-0 sm:right-1 top-2 sm:top-4 z-20 text-right select-none" aria-hidden="true">
                    <div
                      className="text-[#0E244D] italic font-serif font-bold leading-[1.05] text-lg sm:text-[22px] tracking-tight"
                      style={{ transform: 'rotate(-6deg)' }}
                    >
                      <span className="block pr-3">Learn</span>
                      <span className="block pr-1 text-[#132F63]">Grow</span>
                      <span className="block">Achieve</span>
                    </div>
                    <svg className="w-24 h-4 ml-auto -mt-0.5 text-[#E19C1C]" viewBox="0 0 96 16" fill="none">
                      <path d="M6 12 C 32 4, 64 2, 90 6" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                      <path d="M18 14 C 42 9, 68 8, 86 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </div>

                  {/* Golden Circle Backdrop */}
                  <div
                    className="absolute bottom-8 sm:bottom-10 w-[260px] h-[260px] sm:w-[320px] sm:h-[320px] lg:w-[330px] lg:h-[330px] rounded-full bg-[#F5B82E] shadow-inner"
                    aria-hidden="true"
                  />

                  {/* Student Image */}
                  <img
                    src="/hero-student.png"
                    alt="Smiling university student holding course notebooks"
                    className="relative z-10 w-[250px] sm:w-[295px] lg:w-[305px] h-auto object-contain object-bottom select-none drop-shadow-[0_14px_24px_rgba(11,27,59,0.14)]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Overlapping Floating Stats Counter Bar */}
        <section className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 sm:-mt-12">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F0] shadow-[0_18px_45px_rgba(15,23,42,0.08)] px-5 py-5 sm:px-8 sm:py-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-5 gap-x-4 lg:gap-0 lg:divide-x lg:divide-slate-200/80">
              <div className="flex items-center gap-3.5 sm:gap-4 lg:px-5 first:lg:pl-1">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#EEF4FF] text-[#2563EB] flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-extrabold text-[#0B1B3B] leading-tight">
                    {stats?.totalCourses || allCoursesCount}
                  </p>
                  <p className="text-xs text-[#64748B] font-medium">Courses in Course</p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 sm:gap-4 lg:px-5">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-extrabold text-[#0B1B3B] leading-tight">
                    {(stats?.totalStudents || totalStudentsCount).toLocaleString()}
                  </p>
                  <p className="text-xs text-[#64748B] font-medium">Active Learners</p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 sm:gap-4 lg:px-5">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#FFFBEB] text-[#D97706] flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-extrabold text-[#0B1B3B] leading-tight">
                    {stats?.completionRate ? `${stats.completionRate}%` : '100%'}
                  </p>
                  <p className="text-xs text-[#64748B] font-medium">Completion Rate</p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 sm:gap-4 lg:px-5 last:lg:pr-1">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#F5F3FF] text-[#7C3AED] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-extrabold text-[#0B1B3B] leading-tight">
                    {stats?.totalInstructors || 1}
                  </p>
                  <p className="text-xs text-[#64748B] font-medium">Verified Instructor</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Course Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF4FF] border border-[#D8E5FA] text-[#1746A2] text-[11px] font-bold uppercase tracking-wider">
              <Layers className="w-3.5 h-3.5" />
              <span>Curriculum Tracks</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B1B3B] tracking-tight">
              Top Learning Paths
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] max-w-xl">
              Explore specialized curriculum designed by industry leaders to build job-ready technical expertise.
            </p>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200 hover:border-[#2563EB] hover:bg-[#F5F9FF] text-[#0B1B3B] hover:text-[#0C63E4] text-xs font-bold shadow-2xs transition-all self-start sm:self-auto shrink-0"
          >
            <span>View All Paths</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
          {activeCategories.map((cat) => (
            <Link
              key={cat.id}
              to={`/courses?category=${cat.slug}`}
              className="group relative p-5 bg-white border border-slate-200/85 rounded-2xl shadow-[0_4px_18px_rgba(15,23,42,0.03)] hover:border-[#3B82F6]/60 hover:shadow-[0_14px_30px_rgba(37,99,235,0.1)] hover:-translate-y-1 transition-all duration-200 text-center flex flex-col items-center justify-between gap-3 overflow-hidden"
            >
              <span className="w-13 h-13 rounded-2xl bg-gradient-to-br from-[#F0F6FF] to-[#E3EEFE] border border-[#DCE7FB] flex items-center justify-center text-2xl sm:text-3xl group-hover:scale-105 group-hover:from-[#2563EB]/10 group-hover:to-[#D49111]/15 transition-all duration-200">
                {cat.image || '📚'}
              </span>
              <div className="space-y-1.5">
                <h3 className="text-xs sm:text-[13px] font-bold text-[#0B1B3B] group-hover:text-[#0C63E4] transition-colors line-clamp-2 leading-snug">
                  {cat.name}
                </h3>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 group-hover:bg-[#EEF4FF] text-[11px] text-slate-500 group-hover:text-[#1746A2] font-semibold transition-colors">
                  {cat.course_count ?? 0} courses
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Courses */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-[#B47709] text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Popular Programs</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B1B3B] tracking-tight">
              Featured Courses
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] max-w-xl">
              High-impact programs featuring structured video modules, live sessions, and hands-on assessments.
            </p>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200 hover:border-[#2563EB] hover:bg-[#F5F9FF] text-[#0B1B3B] hover:text-[#0C63E4] text-xs font-bold shadow-2xs transition-all self-start sm:self-auto shrink-0"
          >
            <span>Explore Catalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-80 bg-slate-200/70 border border-slate-200 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </section>

      {/* Community Reviews & Student Voices */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#F3F7FF] via-white to-[#FFFBF2] rounded-3xl border border-[#DCE6F8] p-6 sm:p-10 lg:p-12 shadow-[0_18px_50px_rgba(15,23,42,0.05)] space-y-10">
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 pb-7 border-b border-slate-200/80">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-[#B47709] text-xs font-bold">
                <Star className="w-3.5 h-3.5 text-[#D99416] fill-[#D99416]" />
                <span>
                  {approvedReviews.length > 0
                    ? `${avgRating} / 5.0 Rated by Verified Scholars`
                    : 'Verified Scholar Feedback & Ratings'}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold text-[#0B1B3B] tracking-tight">
                Community Reviews &amp; Student Voices
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                Authentic feedback from learners, working developers, and engineers advancing their careers through our curriculum.
              </p>
            </div>

            <Link
              to="/reviews"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-[#0B1B3B] to-[#163673] hover:from-[#102652] hover:to-[#1E4694] text-white text-xs font-bold shadow-[0_8px_20px_rgba(11,27,59,0.2)] transition-all hover:-translate-y-0.5 shrink-0 self-start md:self-auto"
            >
              <span>View All {approvedReviews.length} Reviews</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Review Cards Grid or Empty State */}
          {approvedReviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
              {approvedReviews.slice(0, 4).map((rev) => (
                <div
                  key={rev.id}
                  className="relative bg-white rounded-2xl border border-slate-200/85 p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] hover:border-[#93B8F9] hover:shadow-[0_14px_32px_rgba(37,99,235,0.08)] hover:-translate-y-0.5 transition-all flex flex-col justify-between space-y-5 group"
                >
                  <Quote className="w-6 h-6 text-[#E2ECFE] group-hover:text-[#BFD6FC] transition-colors absolute top-5 right-5" />

                  <div className="space-y-3.5">
                    {/* Stars */}
                    <div className="flex items-center gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating ? 'fill-[#F5B82E] text-[#F5B82E]' : 'text-slate-200 fill-slate-200'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Title & Comment */}
                    <div className="space-y-2">
                      <h4 className="text-[13px] font-bold text-[#0B1B3B] line-clamp-1 group-hover:text-[#0C63E4] transition-colors pr-6">
                        &ldquo;{rev.review_title || 'Outstanding Experience'}&rdquo;
                      </h4>
                      <p className="text-xs text-[#475569] line-clamp-4 leading-relaxed">
                        {rev.comment}
                      </p>
                    </div>
                  </div>

                  {/* Author Info */}
                  <div className="pt-3.5 border-t border-slate-100 flex items-center gap-3">
                    {rev.student_avatar ? (
                      <img
                        src={rev.student_avatar}
                        alt={rev.student_name}
                        className="w-9 h-9 rounded-full object-cover ring-2 ring-[#E8F0FE] shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0C63E4] to-[#17366E] text-white font-bold text-xs flex items-center justify-center ring-2 ring-[#E8F0FE] shrink-0">
                        {(rev.student_name?.[0] || 'S').toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B1B3B] truncate">
                        {rev.student_name}
                      </p>
                      <p className="text-[10.5px] text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 shrink-0" />
                        <span>Verified Scholar</span>
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 px-4 rounded-2xl bg-white border border-slate-200/80 space-y-3">
              <div className="w-12 h-12 rounded-full bg-amber-50 text-[#D99416] flex items-center justify-center mx-auto">
                <Star className="w-6 h-6 fill-[#F5B82E] text-[#F5B82E]" />
              </div>
              <h4 className="text-sm font-bold text-[#0B1B3B]">No approved reviews yet</h4>
              <p className="text-xs text-[#64748B] max-w-md mx-auto">
                Student reviews submitted by learners will appear here once approved by the administrative team.
              </p>
              <Link
                to="/reviews"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0C63E4] hover:underline pt-1"
              >
                <span>Write a review on the Community Reviews page</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {/* Community Trust Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 pt-2">
            <div className="rounded-2xl bg-white/85 border border-slate-200/75 px-4 py-4 text-center shadow-2xs">
              <p className="text-xl sm:text-2xl font-extrabold text-[#0B1B3B]">{avgRating} / 5.0</p>
              <p className="text-[11px] text-[#64748B] font-medium mt-0.5">Average Student Rating</p>
            </div>
            <div className="rounded-2xl bg-white/85 border border-slate-200/75 px-4 py-4 text-center shadow-2xs">
              <p className="text-xl sm:text-2xl font-extrabold text-[#0B1B3B]">
                {stats?.completionRate ? `${stats.completionRate}%` : '98.4%'}
              </p>
              <p className="text-[11px] text-[#64748B] font-medium mt-0.5">Course Completion Rate</p>
            </div>
            <div className="rounded-2xl bg-white/85 border border-slate-200/75 px-4 py-4 text-center shadow-2xs">
              <p className="text-xl sm:text-2xl font-extrabold text-[#0B1B3B]">
                {communityPosts.length > 0 ? communityPosts.length : 0} Topics
              </p>
              <p className="text-[11px] text-[#64748B] font-medium mt-0.5">Active Forum Discussions</p>
            </div>
            <div className="rounded-2xl bg-white/85 border border-slate-200/75 px-4 py-4 text-center shadow-2xs">
              <p className="text-xl sm:text-2xl font-extrabold text-[#0B1B3B]">100%</p>
              <p className="text-[11px] text-[#64748B] font-medium mt-0.5">Verifiable Certificates</p>
            </div>
          </div>
        </div>
      </section>

      {/* Key Architectural Highlights */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#08152E] via-[#0B1B3B] to-[#102956] text-white py-16 sm:py-20">
        {/* Subtle Decorative Radial Glows */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-blue-500/10 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-amber-400/10 blur-3xl" aria-hidden="true" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Platform Capabilities</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
              Built for Serious Online Academies
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Everything instructors and institutions need to deliver structured learning, live cohorts, and trusted credentials worldwide.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            <div className="group p-6 sm:p-7 rounded-2xl bg-white/[0.04] backdrop-blur-xs border border-white/10 hover:border-blue-400/40 hover:bg-white/[0.06] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-400/25 text-blue-300 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Play className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <h3 className="text-base sm:text-lg font-bold text-white">Full Classroom Player</h3>
                <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  Adaptive HD video player with playback speed controls, structured curriculum drawer, downloadable resources, and discussion threads.
                </p>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-[11px] font-semibold text-blue-300">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Progress auto-tracked per lesson</span>
              </div>
            </div>

            <div className="group p-6 sm:p-7 rounded-2xl bg-white/[0.04] backdrop-blur-xs border border-white/10 hover:border-emerald-400/40 hover:bg-white/[0.06] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Video className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <h3 className="text-base sm:text-lg font-bold text-white">Live Zoom &amp; Meet Webinars</h3>
                <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  Schedule and host interactive coaching workshops, cohort Q&amp;A sessions, and real-time attendance tracking with direct join links.
                </p>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-[11px] font-semibold text-emerald-300">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Instant student calendar reminders</span>
              </div>
            </div>

            <div className="group p-6 sm:p-7 rounded-2xl bg-white/[0.04] backdrop-blur-xs border border-white/10 hover:border-amber-400/40 hover:bg-white/[0.06] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/25 text-amber-300 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Award className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <h3 className="text-base sm:text-lg font-bold text-white">Automated Certificates</h3>
                <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  Tamper-evident completion certificates with unique verification IDs issued seamlessly upon 100% course &amp; assessment mastery.
                </p>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-[11px] font-semibold text-amber-300">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Public one-click credential check</span>
              </div>
            </div>
          </div>

          <div className="mt-12 text-center">
            <Link
              to="/courses"
              className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#D5910D] to-[#E5A31A] hover:from-[#C08008] hover:to-[#D5910D] text-white font-semibold text-sm shadow-[0_10px_24px_rgba(213,145,13,0.28)] transition-all hover:-translate-y-0.5"
            >
              <span>Start Learning Today</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
    
  );
};
