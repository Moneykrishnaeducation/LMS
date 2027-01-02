import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  Building2,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  CirclePlay,
  ClipboardCheck,
  GraduationCap,
  Layers3,
  Play,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Video,
} from 'lucide-react';

const featureCards = [
  {
    icon: BookOpen,
    eyebrow: 'Learn',
    title: 'A clear path from lesson to lesson',
    description: 'Follow organized courses with video lessons, reading materials, and resources in one focused learning space.',
    tone: 'blue',
  },
  {
    icon: ClipboardCheck,
    eyebrow: 'Practice',
    title: 'Put new skills into practice',
    description: 'Use quizzes and assignments to check your understanding and turn new ideas into useful skills.',
    tone: 'amber',
  },
  {
    icon: Target,
    eyebrow: 'Progress',
    title: 'See how far you have come',
    description: 'Keep track of completed lessons, course progress, feedback, and certificates from your learner workspace.',
    tone: 'green',
  },
];

const learningTools = [
  { icon: CirclePlay, label: 'Video lessons' },
  { icon: ClipboardCheck, label: 'Quizzes & assignments' },
  { icon: Video, label: 'Live classes' },
  { icon: Award, label: 'Course certificates' },
];

const learningSteps = [
  { number: '01', title: 'Choose your next goal', text: 'Find a course that matches the skill you want to build.' },
  { number: '02', title: 'Learn in clear steps', text: 'Move through lessons and resources at a pace that works for you.' },
  { number: '03', title: 'Practice as you go', text: 'Use quizzes and assignments to apply what each course teaches.' },
  { number: '04', title: 'See your progress', text: 'Review completed lessons, feedback, and course milestones in one place.' },
];

const lmsRoles = [
  {
    icon: GraduationCap,
    title: 'For learners',
    text: 'Keep courses, lessons, assignments, live classes, and achievements together in your personal learning space.',
    color: 'blue',
  },
  {
    icon: Users,
    title: 'For instructors',
    text: 'Organize course materials, guide your learners, review submissions, and keep your classes moving.',
    color: 'amber',
  },
  {
    icon: Building2,
    title: 'For learning teams',
    text: 'Manage courses and learners from a shared workspace with tools for oversight and day-to-day support.',
    color: 'green',
  },
];

const commonQuestions = [
  {
    question: 'How do I get started?',
    answer: 'Browse the available courses directly from the Courses page. Sign in when you are ready to access your learner workspace and continue your enrolled learning.',
  },
  {
    question: 'What can I do inside a course?',
    answer: 'Courses can include video lessons, reading resources, quizzes, assignments, and progress tracking. The available activities depend on the course.',
  },
  {
    question: 'Can I learn at my own pace?',
    answer: 'Course lessons and progress are available from your learner workspace, so you can return to your learning and pick up where you left off.',
  },
  {
    question: 'Where can I see my course progress?',
    answer: 'After signing in, open your student dashboard or My Courses to review your enrollments and course progress.',
  },
];

export const LandingPage: React.FC = () => {
  const { hash } = useLocation();
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    if (!hash) return;
    const targetId = decodeURIComponent(hash.slice(1));
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [hash]);

  useEffect(() => {
    const updateScrollTopVisibility = () => setShowScrollTop(window.scrollY > 400);
    updateScrollTopVisibility();
    window.addEventListener('scroll', updateScrollTopVisibility, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollTopVisibility);
  }, []);

  return (
    <div className="overflow-x-clip bg-white text-slate-900">
    <section id="about" className="relative isolate scroll-mt-24 overflow-hidden bg-gradient-to-br from-[#f1f6ff] via-[#f8fbff] to-[#eef6ff]">
      {/* Background atmospheric glow & decorative curved ribbons */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-28 -top-36 h-[30rem] w-[30rem] rounded-full bg-blue-200/50 blur-3xl" />
        <div className="absolute -right-24 top-20 h-[28rem] w-[28rem] rounded-full bg-amber-100/70 blur-3xl" />
        <div className="absolute bottom-8 left-1/3 h-64 w-64 rounded-full bg-emerald-100/45 blur-3xl" />
        <svg
          viewBox="0 0 1440 680"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <path
            d="M -60 120 C 160 40, 260 260, 120 420"
            fill="none"
            stroke="#bfdbfe"
            strokeOpacity="0.45"
            strokeWidth="54"
            strokeLinecap="round"
          />
          <circle cx="1390" cy="140" r="170" fill="#dbeafe" fillOpacity="0.38" />
        </svg>
      </div>

      {/* Subtle top-right dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-8 top-10 -z-10 hidden grid-cols-5 gap-2.5 lg:grid"
      >
        {Array.from({ length: 15 }).map((_, idx) => (
          <span key={idx} className="h-1.5 w-1.5 rounded-full bg-[#9ec0fa]/70" />
        ))}
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 pb-24 pt-14 sm:px-8 sm:pb-28 sm:pt-20 lg:grid-cols-2 lg:gap-12 lg:px-10 lg:pb-32 lg:pt-24">
        <div className="relative z-10 mx-auto max-w-2xl text-center lg:mx-0 lg:text-left">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/90 px-4 py-2 text-xs font-bold text-[#1447b8] shadow-[0_6px_18px_rgba(15,82,214,0.08)] backdrop-blur-xs sm:text-sm">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>Money Krishna Education</span>
          </div>
          <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-[#081736] sm:text-5xl lg:text-[58px]">
            Learn with purpose.
            <span className="mt-2 block">
              <span className="relative inline-block bg-gradient-to-r from-[#0a49cb] via-[#1769E8] to-[#0ea554] bg-clip-text text-transparent">
                Grow with confidence.
              </span>
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8 lg:mx-0">
            Build practical skills through guided courses, hands-on practice, and a learning experience designed to keep you moving forward.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3.5 sm:flex-row lg:justify-start">
            <Link
              to="/courses"
              className="group inline-flex items-center justify-center gap-3 rounded-full bg-gradient-to-r from-[#0946c6] via-[#135be0] to-[#1e6ff0] py-2.5 pl-7 pr-2.5 text-sm font-bold text-white shadow-[0_12px_26px_rgba(15,82,214,0.28)] transition hover:-translate-y-0.5 hover:from-[#073ab0] hover:to-[#155cd6]"
            >
              <span>Browse courses</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 transition group-hover:translate-x-0.5 group-hover:bg-white/25">
                <ArrowRight className="h-4 w-4 text-white" aria-hidden="true" />
              </span>
            </Link>
            <a
              href="#platform"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200/90 bg-white/90 px-7 py-3 text-sm font-bold text-[#0B1B3B] shadow-[0_4px_14px_rgba(15,23,42,0.04)] backdrop-blur-xs transition hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white hover:shadow-[0_8px_20px_rgba(15,43,91,0.08)]"
            >
              Explore the platform
              <ArrowDown className="h-4 w-4 text-[#1769E8]" aria-hidden="true" />
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5 text-xs font-semibold text-slate-600 lg:justify-start">
            {['Learn at your pace', 'Practice as you go', 'Track your progress'].map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/60 bg-white/80 px-3 py-1.5 shadow-2xs"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                </span>
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="relative mx-auto flex min-h-[340px] w-full max-w-[540px] items-center justify-center sm:min-h-[450px]">
          <div className="absolute left-1/2 top-1/2 h-[270px] w-[270px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-[#ffd15c] via-[#f5b82e] to-[#f59e0b] shadow-[0_24px_60px_rgba(245,158,11,0.28)] sm:h-[375px] sm:w-[375px]" />
          <div className="absolute left-1/2 top-1/2 h-[315px] w-[315px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-200/80 sm:h-[435px] sm:w-[435px]" />
          <div className="absolute left-1/2 top-1/2 h-[350px] w-[350px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-blue-200/65 sm:h-[480px] sm:w-[480px]" />
          <img
            src="/hero-student.png"
            alt="Student ready to learn with Money Krishna Education"
            className="relative z-10 max-h-[370px] w-auto max-w-[85%] object-contain drop-shadow-[0_22px_30px_rgba(11,27,59,0.18)] sm:max-h-[480px]"
          />
          <div className="absolute left-0 top-10 z-20 flex max-w-[calc(100%-0.5rem)] items-center gap-3 rounded-2xl border border-white/90 bg-white/95 p-3 shadow-[0_18px_40px_rgba(11,27,59,0.12)] ring-1 ring-blue-100/70 backdrop-blur-xs sm:left-0 sm:top-16 sm:p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcebff] to-[#bad6ff] text-[#0d50d2]">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-extrabold text-[#0B1B3B] sm:text-sm">Guided courses</span>
              <span className="mt-0.5 block text-[11px] font-medium text-slate-500">One step at a time</span>
            </span>
          </div>
          <div className="absolute bottom-9 right-0 z-20 flex max-w-[calc(100%-0.5rem)] items-center gap-3 rounded-2xl border border-white/90 bg-white/95 p-3 shadow-[0_18px_40px_rgba(11,27,59,0.12)] ring-1 ring-emerald-100/80 backdrop-blur-xs sm:bottom-14 sm:right-0 sm:p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#d3f9e3] to-[#aaf2c8] text-[#059648]">
              <Target className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-extrabold text-[#0B1B3B] sm:text-sm">Your progress</span>
              <span className="mt-0.5 block text-[11px] font-medium text-slate-500">A record of every milestone</span>
            </span>
          </div>
          <div className="absolute right-6 top-6 z-0 hidden h-20 w-20 rounded-3xl border-2 border-dashed border-blue-300/80 sm:block" />
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-14 overflow-hidden" aria-hidden="true">
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="h-full w-full">
          <path d="M0 42C220 75 380 18 620 40C860 62 1080 68 1440 22V80H0V42Z" fill="#f3f8ff" />
        </svg>
      </div>
    </section>

    <section
      id="platform"
      className="relative isolate scroll-mt-24 overflow-hidden bg-gradient-to-b from-[#f3f8ff] via-[#f8fbff] to-[#eef5ff] py-16 sm:py-24"
    >
      {/* Background decorative curved ribbons */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 520"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
      >
        <defs>
          <linearGradient id="platformLeftArc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#eff6ff" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="platformRightArc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c7dffe" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#e0efff" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        <path
          d="M -60 -40 C 120 -10, 210 130, 110 270 C 40 370, -40 420, -100 440"
          fill="none"
          stroke="url(#platformLeftArc)"
          strokeWidth="68"
          strokeLinecap="round"
        />
        <circle cx="1370" cy="180" r="190" fill="url(#platformRightArc)" fillOpacity="0.55" />
        <circle cx="1430" cy="180" r="110" fill="#f8fbff" fillOpacity="0.85" />
        <path
          d="M 1180 540 C 1220 420, 1320 350, 1480 330"
          fill="none"
          stroke="#dbeafe"
          strokeWidth="52"
          strokeOpacity="0.55"
        />
      </svg>

      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center justify-center gap-3 sm:gap-5">
            <span
              aria-hidden="true"
              className="hidden h-px w-20 bg-gradient-to-r from-transparent to-blue-200 sm:block sm:w-28"
            />
            <span className="inline-flex items-center gap-2 rounded-full bg-[#e4efff] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#1a56d6] shadow-[0_2px_10px_rgba(29,86,216,0.08)] sm:text-xs">
              <GraduationCap className="h-4 w-4 fill-[#1a56d6] text-[#1a56d6]" aria-hidden="true" />
              <span>A better way to learn</span>
            </span>
            <span
              aria-hidden="true"
              className="hidden h-px w-20 bg-gradient-to-l from-transparent to-blue-200 sm:block sm:w-28"
            />
          </div>

          <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-[#0B1B3B] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
            Everything you need to keep{' '}
            <span className="relative inline-block text-[#0ea554]">
              growing
              <svg
                aria-hidden="true"
                viewBox="0 0 180 14"
                preserveAspectRatio="none"
                className="absolute -bottom-1.5 left-0 h-3 w-full"
              >
                <path
                  d="M 2 9 Q 88 1, 178 8"
                  fill="none"
                  stroke="#18b460"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-sm font-medium leading-7 text-slate-600 sm:text-base">
            Bring lessons, practice, feedback, and progress together in one learning space.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3 lg:gap-7">
          {featureCards.map(({ icon: Icon, eyebrow, title, description, tone }) => {
            const theme = tone === 'amber'
              ? {
                  iconWrap: 'bg-gradient-to-br from-[#fff3d6] to-[#ffdf9e] text-[#d97706] shadow-[0_8px_20px_rgba(217,119,6,0.14)]',
                  blob: 'bg-amber-100/70',
                  dot: 'bg-[#fddba2]',
                  eyebrow: 'text-[#d97706]',
                  line: 'bg-[#fcd592]',
                  button: 'bg-gradient-to-r from-[#d67502] to-[#ed8b0e] shadow-[0_8px_18px_rgba(217,119,6,0.28)] hover:from-[#bf6600] hover:to-[#d97706]',
                  arcOuter: '#fde68a',
                  arcMid: '#fcd34d',
                  arcInner: '#fef3c7',
                }
              : tone === 'green'
                ? {
                    iconWrap: 'bg-gradient-to-br from-[#d3f9e3] to-[#aaf2c8] text-[#059648] shadow-[0_8px_20px_rgba(5,150,72,0.14)]',
                    blob: 'bg-emerald-100/70',
                    dot: 'bg-[#a6ecc4]',
                    eyebrow: 'text-[#0c9c4e]',
                    line: 'bg-[#9ae5bc]',
                    button: 'bg-gradient-to-r from-[#059648] to-[#12b45d] shadow-[0_8px_18px_rgba(5,150,72,0.28)] hover:from-[#047d3b] hover:to-[#0c9c4e]',
                    arcOuter: '#bbf7d0',
                    arcMid: '#86efac',
                    arcInner: '#dcfce7',
                  }
                : {
                    iconWrap: 'bg-gradient-to-br from-[#dcebff] to-[#bad6ff] text-[#0d50d2] shadow-[0_8px_20px_rgba(13,80,210,0.14)]',
                    blob: 'bg-blue-100/70',
                    dot: 'bg-[#b8d4fc]',
                    eyebrow: 'text-[#1860e0]',
                    line: 'bg-[#9ec2f9]',
                    button: 'bg-gradient-to-r from-[#0b49c9] to-[#1a66ea] shadow-[0_8px_18px_rgba(15,82,214,0.28)] hover:from-[#083cae] hover:to-[#1355ce]',
                    arcOuter: '#bfdbfe',
                    arcMid: '#93c5fd',
                    arcInner: '#dbeafe',
                  };
            return (
              <article
                key={title}
                className="group relative flex flex-col overflow-hidden rounded-[26px] border border-white/90 bg-white p-7 shadow-[0_18px_45px_rgba(15,43,91,0.08)] ring-1 ring-blue-100/50 transition duration-200 hover:-translate-y-1 hover:shadow-[0_24px_52px_rgba(15,43,91,0.12)] sm:p-8"
              >
                {/* Bottom-right concentric curved arcs */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 180 140"
                  className="pointer-events-none absolute bottom-0 right-0 h-32 w-40 opacity-65"
                >
                  <circle cx="180" cy="145" r="128" fill={theme.arcInner} fillOpacity="0.7" />
                  <circle cx="180" cy="145" r="96" fill={theme.arcOuter} fillOpacity="0.6" />
                  <circle cx="180" cy="145" r="64" fill={theme.arcMid} fillOpacity="0.45" />
                </svg>

                {/* Top row: Icon badge + dot grid */}
                <div className="relative z-10 flex items-start justify-between">
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -right-5 top-1.5 h-12 w-12 rounded-full ${theme.blob}`}
                    />
                    <div
                      className={`relative flex h-16 w-16 items-center justify-center rounded-2xl ${theme.iconWrap}`}
                    >
                      <Icon className="h-7 w-7 stroke-[2.2]" aria-hidden="true" />
                    </div>
                  </div>

                  <div aria-hidden="true" className="grid grid-cols-4 gap-2 pt-1.5">
                    {Array.from({ length: 12 }).map((_, dotIdx) => (
                      <span key={dotIdx} className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} />
                    ))}
                  </div>
                </div>

                {/* Eyebrow + accent line */}
                <div className="relative z-10 mt-7 flex items-center gap-3">
                  <p className={`text-xs font-extrabold uppercase tracking-[0.08em] ${theme.eyebrow}`}>
                    {eyebrow}
                  </p>
                  <span aria-hidden="true" className={`h-[2px] w-10 rounded-full ${theme.line}`} />
                </div>

                <h3 className="relative z-10 mt-2.5 text-xl font-extrabold leading-snug tracking-tight text-[#0B1B3B]">
                  {title}
                </h3>
                <p className="relative z-10 mt-3 flex-1 text-sm leading-6 text-slate-600">
                  {description}
                </p>

                <div className="relative z-10 mt-7">
                  <Link
                    to="/courses"
                    className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5 group-hover:gap-3 ${theme.button}`}
                  >
                    Get started <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>

    <section
      id="features"
      className="relative isolate scroll-mt-24 overflow-hidden bg-gradient-to-br from-[#eff5ff] via-[#f7faff] to-[#eaf2ff] py-16 sm:py-24"
    >
      {/* Background decorative curved ribbons */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 600"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
      >
        <defs>
          <linearGradient id="featuresWaveTopLeft" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#bfdbfe" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.25" />
          </linearGradient>
          <linearGradient id="featuresWaveBottom" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#eff6ff" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <path
          d="M -60 -20 L 210 -20 C 170 70, 90 120, -60 155 Z"
          fill="url(#featuresWaveTopLeft)"
        />
        <path
          d="M 1180 -20 L 1280 -20 C 1170 150, 1060 280, 920 350 L 820 350 C 980 230, 1090 100, 1180 -20 Z"
          fill="#dbeafe"
          fillOpacity="0.45"
        />
        <path
          d="M -40 620 C 180 480, 470 430, 760 500 C 1020 560, 1250 470, 1490 360 L 1490 620 Z"
          fill="url(#featuresWaveBottom)"
        />
        <path
          d="M 1220 620 C 1270 500, 1360 440, 1480 435 L 1480 620 Z"
          fill="#93c5fd"
          fillOpacity="0.5"
        />
      </svg>

      {/* Top-right decorative dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-8 -z-10 hidden grid-cols-5 gap-2.5 sm:grid lg:right-10"
      >
        {Array.from({ length: 15 }).map((_, idx) => (
          <span key={idx} className="h-1.5 w-1.5 rounded-full bg-[#9cc0fb]/80" />
        ))}
      </div>

      {/* Bottom-left decorative dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-8 left-6 -z-10 hidden grid-cols-4 gap-2.5 sm:grid lg:left-10"
      >
        {Array.from({ length: 12 }).map((_, idx) => (
          <span key={idx} className="h-1.5 w-1.5 rounded-full bg-[#9cc0fb]/75" />
        ))}
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14 lg:px-10">
        {/* Left column */}
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/75 bg-[#e6efff]/90 px-4 py-1.5 text-xs font-bold text-[#1447b8] shadow-[0_2px_10px_rgba(15,82,214,0.06)] sm:text-[13px]">
            <Layers3 className="h-4 w-4 text-[#0d50d2]" aria-hidden="true" />
            <span>One connected learning journey</span>
          </div>

          <h2 className="mt-5 text-3xl font-extrabold leading-[1.12] tracking-tight text-[#081736] sm:text-4xl lg:text-[42px]">
            From your first lesson to your next{' '}
            <span className="relative inline-block text-[#0b4fd6]">
              achievement
              <svg
                aria-hidden="true"
                viewBox="0 0 260 16"
                preserveAspectRatio="none"
                className="absolute -bottom-2 left-0 h-3 w-full"
              >
                <path
                  d="M 2 10 Q 95 2, 185 8 Q 225 10, 258 7"
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 80 12 Q 150 7, 220 11"
                  fill="none"
                  stroke="#60a5fa"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeOpacity="0.8"
                />
              </svg>
            </span>
          </h2>

          <p className="mt-6 max-w-md text-sm leading-7 text-slate-600 sm:text-[15px]">
            Make progress in small, meaningful steps. Your course materials, practice activities, and learning milestones stay together as you build new skills.
          </p>

          <div className="relative mt-8 flex flex-wrap items-end justify-between gap-6">
            <Link
              to="/login"
              className="group inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-[#0946c6] via-[#1057df] to-[#1e6ff0] py-2.5 pl-7 pr-2.5 text-sm font-bold text-white shadow-[0_12px_26px_rgba(15,82,214,0.3)] transition hover:-translate-y-0.5 hover:from-[#073ab0] hover:to-[#155cd6]"
            >
              <span>Sign in to continue</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 transition group-hover:translate-x-0.5 group-hover:bg-white/25">
                <ArrowRight className="h-4 w-4 text-white" aria-hidden="true" />
              </span>
            </Link>

            {/* Stacked blue books & graduation cap illustration */}
            <svg
              aria-hidden="true"
              viewBox="0 0 220 170"
              className="-mb-4 h-36 w-48 shrink-0 drop-shadow-[0_18px_20px_rgba(15,50,130,0.2)] sm:h-40 sm:w-52 lg:-mb-12"
            >
              <defs>
                <linearGradient id="bookBlueTop" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
                <linearGradient id="bookBlueSpine" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1e40af" />
                  <stop offset="100%" stopColor="#172554" />
                </linearGradient>
                <linearGradient id="capNavy" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#2563eb" />
                  <stop offset="55%" stopColor="#1e3a8a" />
                  <stop offset="100%" stopColor="#0f2557" />
                </linearGradient>
                <linearGradient id="leafGreen" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#4ade80" />
                  <stop offset="100%" stopColor="#15803d" />
                </linearGradient>
              </defs>

              {/* Soft shadow ellipse */}
              <ellipse cx="118" cy="154" rx="76" ry="11" fill="#1e3a8a" fillOpacity="0.16" />

              {/* Decorative green leaves */}
              <path
                d="M 52 134 C 24 128, 12 104, 10 80 C 32 86, 52 104, 58 132 Z"
                fill="url(#leafGreen)"
              />
              <path d="M 16 86 C 30 100, 42 114, 53 130" fill="none" stroke="#86efac" strokeWidth="1.5" strokeOpacity="0.7" />
              <path
                d="M 50 144 C 26 146, 12 136, 4 122 C 20 116, 40 120, 52 138 Z"
                fill="#22c55e"
              />

              {/* Bottom hardcover book */}
              <path d="M 46 118 L 138 106 L 194 122 L 194 146 L 106 160 L 46 144 Z" fill="url(#bookBlueTop)" />
              <path d="M 106 134 L 188 122 L 188 142 L 106 154 Z" fill="#eff6ff" />
              <path d="M 106 138 L 188 126" stroke="#cbd5e1" strokeWidth="1" />
              <path d="M 106 144 L 188 132" stroke="#cbd5e1" strokeWidth="1" />
              <path d="M 106 149 L 188 137" stroke="#cbd5e1" strokeWidth="1" />
              <path d="M 46 118 L 106 134 L 106 160 L 46 144 Z" fill="url(#bookBlueSpine)" />
              <path d="M 46 118 L 138 106 L 194 122 L 106 134 Z" fill="#60a5fa" />
              <path d="M 46 118 C 38 122, 38 138, 46 144 L 54 146 C 48 139, 48 124, 54 120 Z" fill="#1e3a8a" />

              {/* Golden bookmark ribbon */}
              <path d="M 76 138 L 86 140 L 84 162 L 79 158 L 74 162 Z" fill="#fbbf24" />
              <path d="M 76 138 L 82 139 L 80 158 L 74 162 Z" fill="#f59e0b" />

              {/* Top hardcover book */}
              <path d="M 58 88 L 142 78 L 188 90 L 188 112 L 106 124 L 58 112 Z" fill="url(#bookBlueTop)" />
              <path d="M 106 100 L 182 90 L 182 108 L 106 119 Z" fill="#f8fafc" />
              <path d="M 106 105 L 182 95" stroke="#cbd5e1" strokeWidth="1" />
              <path d="M 106 111 L 182 101" stroke="#cbd5e1" strokeWidth="1" />
              <path d="M 58 88 L 106 100 L 106 124 L 58 112 Z" fill="url(#bookBlueSpine)" />
              <path d="M 58 88 L 142 78 L 188 90 L 106 100 Z" fill="#60a5fa" />
              <path d="M 58 88 C 51 92, 51 106, 58 112 L 65 113 C 60 107, 60 94, 65 90 Z" fill="#1e3a8a" />

              {/* Graduation cap base */}
              <path d="M 88 54 L 88 80 C 88 92, 152 92, 152 80 L 152 54 Z" fill="#172554" />
              <path d="M 88 54 L 88 79 C 88 89, 120 91, 120 91 L 120 56 Z" fill="#1e3a8a" />
              {/* Graduation cap mortarboard */}
              <polygon points="120,20 184,42 120,64 56,42" fill="url(#capNavy)" stroke="#1e40af" strokeWidth="1" />
              <polygon points="120,20 184,42 120,64 120,20" fill="#2563eb" fillOpacity="0.35" />
              {/* Gold tassel */}
              <circle cx="120" cy="42" r="4" fill="#fbbf24" />
              <path d="M 120 42 L 160 54 L 160 76" fill="none" stroke="#fbbf24" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              <polygon points="154,75 166,75 169,95 151,95" fill="#f59e0b" />
              <path d="M 157 78 L 156 94 M 160 78 L 160 94 M 163 78 L 164 94" stroke="#fde68a" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* Right column: Toolkit card */}
        <div className="relative overflow-hidden rounded-[28px] border border-white/95 bg-white shadow-[0_26px_65px_rgba(15,48,118,0.12)] ring-1 ring-blue-100/75">
          {/* Top royal-blue pill header tab */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-tl-[26px] rounded-br-none rounded-tr-[26px] bg-gradient-to-r from-[#043cb5] via-[#135be0] to-[#3b82f6] px-6 py-4 text-white shadow-[0_10px_24px_rgba(13,75,204,0.22)] sm:mr-14 sm:rounded-tr-full sm:rounded-br-full">
            <div className="flex items-center gap-2.5">
              <GraduationCap className="h-5 w-5 fill-white text-white shrink-0" aria-hidden="true" />
              <span className="text-xs font-extrabold uppercase tracking-[0.06em] whitespace-nowrap sm:text-[13px]">
                Your Learning Toolkit
              </span>
            </div>
            <span aria-hidden="true" className="hidden h-5 w-px bg-white/30 sm:block" />
            <div className="flex items-center gap-2 text-xs font-medium text-blue-50 whitespace-nowrap sm:text-[13px]">
              <span>Learn, practice, grow</span>
              <TrendingUp className="h-4 w-4 text-white" aria-hidden="true" />
            </div>
          </div>

          {/* 2x2 tool grid */}
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-7 sm:pb-5">
            {learningTools.map(({ icon: Icon, label }, index) => {
              const styles = [
                {
                  iconBox: 'bg-[#dceaff] text-[#0d50d2]',
                  arrowBtn: 'bg-[#eef4ff] text-[#1757d6] group-hover:bg-[#1757d6] group-hover:text-white',
                  cornerStart: '#bfdbfe',
                  cornerEnd: '#60a5fa',
                },
                {
                  iconBox: 'bg-[#dbf8e8] text-[#0f9f56]',
                  arrowBtn: 'bg-[#e8f9f0] text-[#0c9c4e] group-hover:bg-[#0c9c4e] group-hover:text-white',
                  cornerStart: '#bbf7d0',
                  cornerEnd: '#34d399',
                },
                {
                  iconBox: 'bg-[#ede4ff] text-[#7c2ae8]',
                  arrowBtn: 'bg-[#f3edff] text-[#7c2ae8] group-hover:bg-[#7c2ae8] group-hover:text-white',
                  cornerStart: '#ddd6fe',
                  cornerEnd: '#a78bfa',
                },
                {
                  iconBox: 'bg-[#ffecd9] text-[#ea580c]',
                  arrowBtn: 'bg-[#fff3e8] text-[#ea580c] group-hover:bg-[#ea580c] group-hover:text-white',
                  cornerStart: '#fed7aa',
                  cornerEnd: '#fb923c',
                },
              ][index % 4];

              return (
                <div
                  key={label}
                  className="group relative flex min-h-[124px] items-start gap-4 overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_6px_22px_rgba(15,23,42,0.035)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(15,43,91,0.08)]"
                >
                  {/* Top-right soft gradient curved corner ribbon */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 90 90"
                    className="pointer-events-none absolute right-0 top-0 h-20 w-20"
                  >
                    <defs>
                      <linearGradient id={`toolkitCorner-${index}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={styles.cornerStart} stopOpacity="0.45" />
                        <stop offset="100%" stopColor={styles.cornerEnd} stopOpacity="0.6" />
                      </linearGradient>
                    </defs>
                    <path d="M 10 0 L 90 0 L 90 80 C 62 72, 22 44, 10 0 Z" fill={`url(#toolkitCorner-${index})`} />
                    <path d="M 38 0 L 90 0 L 90 52 C 70 46, 48 28, 38 0 Z" fill={styles.cornerEnd} fillOpacity="0.3" />
                  </svg>

                  <span
                    className={`relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${styles.iconBox}`}
                  >
                    <Icon className="h-6 w-6 stroke-[2.2]" aria-hidden="true" />
                  </span>

                  <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between self-stretch">
                    <div className="pr-4">
                      <span className="block text-[15px] font-extrabold leading-snug text-[#0B1B3B]">
                        {label}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-slate-500">
                        Built into your course experience.
                      </span>
                    </div>
                    <div className="mt-2 flex justify-end">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full transition ${styles.arrowBtn}`}
                        aria-hidden="true"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom community banner */}
          <div className="mx-5 mb-5 flex items-center justify-between gap-3 rounded-2xl border border-blue-100/75 bg-gradient-to-r from-[#eaf2ff] via-[#eff5ff] to-[#f4f8ff] px-5 py-3.5 sm:mx-7 sm:mb-7">
            <div className="flex items-center gap-3 min-w-0">
              <Users className="h-5 w-5 shrink-0 text-[#0f52d6]" aria-hidden="true" />
              <span className="text-xs font-semibold text-[#1e2f4f] sm:text-sm">
                Stay connected with instructors and your learning community.
              </span>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#0f52d6]" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>

    <section
      id="how-it-works"
      className="relative isolate scroll-mt-24 overflow-hidden bg-gradient-to-b from-[#f3f8ff] via-[#ffffff] to-[#eef5ff] py-16 sm:py-24"
    >
      {/* Background corner waves & shapes matching sections above */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 560"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
      >
        <defs>
          <linearGradient id="journeyTopLeft" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="journeyBottomRight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.55" />
            <stop offset="55%" stopColor="#1d63e8" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#0b3fa8" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        {/* Top-left curved sky-blue ribbons */}
        <path d="M 0 0 L 210 0 C 175 68, 95 110, 0 135 Z" fill="url(#journeyTopLeft)" />
        <path d="M 0 0 L 140 0 C 105 55, 65 82, 0 98 Z" fill="#60a5fa" fillOpacity="0.4" />
        <path d="M 0 165 C 90 120, 210 110, 290 0 L 235 0 C 170 72, 90 105, 0 138 Z" fill="#bfdbfe" fillOpacity="0.45" />
        <circle cx="110" cy="115" r="22" fill="#93c5fd" fillOpacity="0.4" />
        <circle cx="52" cy="152" r="11" fill="#bfdbfe" fillOpacity="0.6" />

        {/* Top-right soft glow */}
        <circle cx="1365" cy="25" r="135" fill="#dbeafe" fillOpacity="0.55" />

        {/* Bottom-left soft wave */}
        <path d="M 0 430 C 110 435, 195 495, 315 560 L 0 560 Z" fill="#dbeafe" fillOpacity="0.5" />

        {/* Bottom-right layered royal-blue waves */}
        <path d="M 1060 560 C 1165 480, 1295 480, 1440 420 L 1440 560 Z" fill="#bfdbfe" fillOpacity="0.65" />
        <path d="M 1160 560 C 1255 505, 1345 470, 1440 445 L 1440 560 Z" fill="url(#journeyBottomRight)" />
        <path d="M 1275 560 C 1335 518, 1390 500, 1440 490 L 1440 560 Z" fill="#0b3fa8" fillOpacity="0.82" />
      </svg>

      {/* Top-right blue dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-8 -z-10 hidden grid-cols-5 gap-2.5 sm:grid lg:right-10"
      >
        {Array.from({ length: 15 }).map((_, idx) => (
          <span key={idx} className="h-1.5 w-1.5 rounded-full bg-[#3b82f6]/75" />
        ))}
      </div>

      {/* Bottom-left books & graduation cap illustration */}
      <svg
        aria-hidden="true"
        viewBox="0 0 210 165"
        className="pointer-events-none absolute bottom-2 left-2 z-0 hidden h-32 w-40 drop-shadow-[0_14px_18px_rgba(15,50,130,0.16)] md:block lg:left-5 lg:h-36 lg:w-44"
      >
        <defs>
          <linearGradient id="jBookTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient id="jBookBottom" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <linearGradient id="jLeaf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#4ade80" />
            <stop offset="100%" stopColor="#15803d" />
          </linearGradient>
        </defs>
        <ellipse cx="108" cy="148" rx="76" ry="10" fill="#1e3a8a" fillOpacity="0.14" />
        {/* Green accent leaves */}
        <path d="M 48 128 C 20 120, 10 92, 12 68 C 34 78, 48 98, 52 126 Z" fill="url(#jLeaf)" />
        <path d="M 44 136 C 18 134, 4 118, 2 100 C 20 100, 36 112, 46 132 Z" fill="#16a34a" />
        {/* Bottom blue book */}
        <path d="M 40 120 L 136 106 L 194 120 L 194 140 L 104 156 L 40 140 Z" fill="url(#jBookBottom)" />
        <path d="M 104 134 L 188 120 L 188 136 L 104 150 Z" fill="#f0f9ff" />
        <path d="M 40 120 L 104 134 L 104 156 L 40 140 Z" fill="#0c4a6e" />
        <path d="M 40 120 L 136 106 L 194 120 L 104 134 Z" fill="#7dd3fc" />
        <path d="M 40 120 C 33 124, 33 135, 40 140 L 48 142 C 42 136, 42 125, 48 122 Z" fill="#075985" />
        {/* Gold bookmark */}
        <path d="M 88 134 L 98 136 L 96 156 L 91 152 L 86 156 Z" fill="#facc15" />
        {/* Middle royal-blue book */}
        <path d="M 48 94 L 136 82 L 188 94 L 188 112 L 104 126 L 48 112 Z" fill="url(#jBookTop)" />
        <path d="M 104 106 L 182 94 L 182 108 L 104 120 Z" fill="#eff6ff" />
        <path d="M 48 94 L 104 106 L 104 126 L 48 112 Z" fill="#1e3a8a" />
        <path d="M 48 94 L 136 82 L 188 94 L 104 106 Z" fill="#93c5fd" />
        {/* Graduation cap */}
        <path d="M 82 54 L 82 78 C 82 88, 140 88, 140 78 L 140 54 Z" fill="#0f172a" />
        <polygon points="111,22 170,42 111,62 52,42" fill="#1e3a8a" stroke="#172554" strokeWidth="1" />
        <circle cx="111" cy="42" r="3.5" fill="#facc15" />
        <path d="M 111 42 L 148 53 L 148 74" fill="none" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
        <polygon points="143,73 153,73 155,90 141,90" fill="#eab308" />
      </svg>

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center justify-center gap-3 sm:gap-5">
            <span aria-hidden="true" className="hidden h-px w-20 bg-gradient-to-r from-transparent to-blue-300 sm:block sm:w-28" />
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#e4efff] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#1a56d6] shadow-[0_2px_10px_rgba(29,86,216,0.08)] sm:text-xs">
              <GraduationCap className="h-4 w-4 fill-[#1a56d6] text-[#1a56d6]" aria-hidden="true" />
              <span>Your learning journey</span>
            </span>
            <span aria-hidden="true" className="hidden h-px w-20 bg-gradient-to-l from-transparent to-blue-300 sm:block sm:w-28" />
          </div>

          <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-[#0B1B3B] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
            A simple way to keep moving{' '}
            <span className="relative inline-block text-[#0b4fd6]">
              forward
              <svg
                aria-hidden="true"
                viewBox="0 0 180 14"
                preserveAspectRatio="none"
                className="absolute -bottom-1.5 left-0 h-3 w-full"
              >
                <path
                  d="M 2 9 Q 88 1, 178 8"
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm font-medium leading-7 text-slate-600 sm:text-base">
            From picking a goal to seeing what you have achieved, your learning stays organized in one place.
          </p>
        </div>

        {/* 4 Step Cards with connectors matching the multi-color toolkit palette */}
        <div className="relative mt-20 grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:mt-24 lg:grid-cols-4 lg:gap-9">
          {learningSteps.map((step, idx) => {
            const stepTheme = [
              {
                border: 'border-blue-200/80',
                shadow: 'shadow-[0_14px_34px_rgba(13,80,210,0.08)] hover:shadow-[0_22px_44px_rgba(13,80,210,0.14)]',
                topStrip: 'from-[#0b49c9] via-[#1d63e8] to-[#60a5fa]',
                ring: 'ring-blue-100',
                iconBg: 'from-[#dcebff] to-[#bad6ff]',
                iconText: 'text-[#0d50d2]',
                pill: 'bg-[#0d50d2]',
                waveBack: '#dbeafe',
                waveFront: '#93c5fd',
              },
              {
                border: 'border-emerald-200/80',
                shadow: 'shadow-[0_14px_34px_rgba(5,150,72,0.08)] hover:shadow-[0_22px_44px_rgba(5,150,72,0.14)]',
                topStrip: 'from-[#057a34] via-[#16a34a] to-[#4ade80]',
                ring: 'ring-emerald-100',
                iconBg: 'from-[#d3f9e3] to-[#aaf2c8]',
                iconText: 'text-[#059648]',
                pill: 'bg-[#059648]',
                waveBack: '#d1fae5',
                waveFront: '#86efac',
              },
              {
                border: 'border-violet-200/80',
                shadow: 'shadow-[0_14px_34px_rgba(124,42,232,0.08)] hover:shadow-[0_22px_44px_rgba(124,42,232,0.14)]',
                topStrip: 'from-[#6d28d9] via-[#7c2ae8] to-[#a78bfa]',
                ring: 'ring-violet-100',
                iconBg: 'from-[#ede4ff] to-[#d8c4ff]',
                iconText: 'text-[#7c2ae8]',
                pill: 'bg-[#7c2ae8]',
                waveBack: '#ede9fe',
                waveFront: '#c4b5fd',
              },
              {
                border: 'border-amber-200/80',
                shadow: 'shadow-[0_14px_34px_rgba(217,119,6,0.08)] hover:shadow-[0_22px_44px_rgba(217,119,6,0.14)]',
                topStrip: 'from-[#c2410c] via-[#ea580c] to-[#fbbf24]',
                ring: 'ring-amber-100',
                iconBg: 'from-[#ffecd9] to-[#ffd4a8]',
                iconText: 'text-[#d97706]',
                pill: 'bg-[#d97706]',
                waveBack: '#fef3c7',
                waveFront: '#fcd34d',
              },
            ][idx % 4];

            return (
              <div key={step.number} className="relative flex flex-col">
                {/* Dashed connector line & circular arrow badge between cards (lg+) */}
                {idx < learningSteps.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-9 top-1/2 z-20 hidden w-9 -translate-y-1/2 items-center justify-center lg:flex"
                  >
                    <span className="absolute inset-x-0 border-t-2 border-dashed border-blue-200" />
                    <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0d50d2] shadow-[0_6px_16px_rgba(13,80,210,0.14)] ring-1 ring-blue-100">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                )}

                <article
                  className={`group relative flex h-full flex-col items-center rounded-[26px] border bg-white px-5 pb-12 pt-12 text-center transition duration-200 hover:-translate-y-1 ${stepTheme.border} ${stepTheme.shadow}`}
                >
                  {/* Colored arched accent strip sitting along top edge */}
                  <span
                    aria-hidden="true"
                    className={`absolute -top-1.5 left-1/2 h-3 w-3/4 -translate-x-1/2 rounded-t-full bg-gradient-to-r ${stepTheme.topStrip}`}
                  />

                  {/* Overlapping circular icon badge */}
                  <div
                    className={`absolute -top-11 left-1/2 flex h-[84px] w-[84px] -translate-x-1/2 items-center justify-center rounded-full bg-white shadow-[0_10px_24px_rgba(15,43,91,0.12)] ring-1 ${stepTheme.ring}`}
                  >
                    <div className={`flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br ${stepTheme.iconBg}`}>
                      {idx === 0 && <Target className={`h-8 w-8 stroke-[2.2] ${stepTheme.iconText}`} aria-hidden="true" />}
                      {idx === 1 && <BookOpen className={`h-8 w-8 stroke-[2.2] ${stepTheme.iconText}`} aria-hidden="true" />}
                      {idx === 2 && <ClipboardCheck className={`h-8 w-8 stroke-[2.2] ${stepTheme.iconText}`} aria-hidden="true" />}
                      {idx === 3 && <Trophy className={`h-8 w-8 stroke-[2.2] ${stepTheme.iconText}`} aria-hidden="true" />}
                    </div>
                  </div>

                  {/* Step number pill */}
                  <span
                    className={`mt-1 inline-flex items-center justify-center rounded-full px-3.5 py-0.5 text-xs font-extrabold tracking-wide text-white shadow-xs ${stepTheme.pill}`}
                  >
                    {step.number}
                  </span>

                  <h3 className="mt-3 text-[17px] font-extrabold leading-snug text-[#0B1B3B]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-5 text-slate-600">{step.text}</p>

                  {/* Bottom decorative layered tinted wave inside card */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 260 44"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-10 w-full overflow-hidden rounded-b-[25px]"
                  >
                    <path
                      d="M 0 18 Q 65 4, 130 18 T 260 12 L 260 44 L 0 44 Z"
                      fill={stepTheme.waveBack}
                      fillOpacity="0.9"
                    />
                    <path
                      d="M 0 26 Q 75 36, 150 22 T 260 22 L 260 44 L 0 44 Z"
                      fill={stepTheme.waveFront}
                      fillOpacity="0.55"
                    />
                  </svg>
                </article>
              </div>
            );
          })}
        </div>

        {/* Bottom centered royal-blue pill CTA with flanking divider lines */}
        <div className="mt-14 flex items-center justify-center gap-5 sm:mt-16">
          <span aria-hidden="true" className="hidden h-px w-24 bg-blue-300/80 sm:block" />
          <Link
            to="/courses"
            className="group inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-[#0946c6] via-[#135be0] to-[#1e6ff0] py-2.5 pl-7 pr-2.5 text-sm font-bold text-white shadow-[0_12px_26px_rgba(15,82,214,0.3)] transition hover:-translate-y-0.5 hover:from-[#073ab0] hover:to-[#155cd6]"
          >
            <span>Explore available courses</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0d50d2] shadow-xs transition group-hover:translate-x-0.5">
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
          <span aria-hidden="true" className="hidden h-px w-24 bg-blue-300/80 sm:block" />
        </div>
      </div>
    </section>

    <section
      id="audiences"
      className="relative isolate scroll-mt-24 overflow-hidden bg-gradient-to-br from-[#f4f8ff] via-[#f8fbff] to-[#f1faf5] py-16 sm:py-24"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 540"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
      >
        <circle cx="80" cy="480" r="180" fill="#dbeafe" fillOpacity="0.4" />
        <circle cx="1370" cy="90" r="160" fill="#d1fae5" fillOpacity="0.45" />
      </svg>

      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center justify-center gap-3 sm:gap-5">
            <span aria-hidden="true" className="hidden h-px w-20 bg-gradient-to-r from-transparent to-blue-200 sm:block sm:w-28" />
            <span className="inline-flex items-center gap-2 rounded-full bg-[#e4efff] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#1a56d6] shadow-[0_2px_10px_rgba(29,86,216,0.08)] sm:text-xs">
              <Users className="h-4 w-4 text-[#1a56d6]" aria-hidden="true" />
              <span>One platform, connected roles</span>
            </span>
            <span aria-hidden="true" className="hidden h-px w-20 bg-gradient-to-l from-transparent to-blue-200 sm:block sm:w-28" />
          </div>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-[#0B1B3B] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
            Made for the people behind{' '}
            <span className="text-[#0b4fd6]">learning</span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm font-medium leading-7 text-slate-600 sm:text-base">
            A learning management system should make it easier to deliver courses and easier to take them.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3 lg:gap-7">
          {lmsRoles.map(({ icon: Icon, title, text, color }) => {
            const theme = color === 'amber'
              ? {
                  iconWrap: 'bg-gradient-to-br from-[#fff3d6] to-[#ffdf9e] text-[#d97706] shadow-[0_8px_20px_rgba(217,119,6,0.14)]',
                  blob: 'bg-amber-100/70',
                  dot: 'bg-[#fddba2]',
                  bar: 'from-[#f59e0b] to-[#d97706]',
                  check: 'text-[#d97706]',
                  checkBg: 'bg-amber-50',
                  arcInner: '#fef3c7',
                  arcOuter: '#fde68a',
                }
              : color === 'green'
                ? {
                    iconWrap: 'bg-gradient-to-br from-[#d3f9e3] to-[#aaf2c8] text-[#059648] shadow-[0_8px_20px_rgba(5,150,72,0.14)]',
                    blob: 'bg-emerald-100/70',
                    dot: 'bg-[#a6ecc4]',
                    bar: 'from-[#22c55e] to-[#057a34]',
                    check: 'text-[#059648]',
                    checkBg: 'bg-emerald-50',
                    arcInner: '#dcfce7',
                    arcOuter: '#bbf7d0',
                  }
                : {
                    iconWrap: 'bg-gradient-to-br from-[#dcebff] to-[#bad6ff] text-[#0d50d2] shadow-[0_8px_20px_rgba(13,80,210,0.14)]',
                    blob: 'bg-blue-100/70',
                    dot: 'bg-[#b8d4fc]',
                    bar: 'from-[#3b82f6] to-[#0d50d2]',
                    check: 'text-[#0d50d2]',
                    checkBg: 'bg-blue-50',
                    arcInner: '#dbeafe',
                    arcOuter: '#bfdbfe',
                  };
            return (
              <article
                key={title}
                className="group relative flex flex-col overflow-hidden rounded-[26px] border border-white/90 bg-white p-7 shadow-[0_18px_45px_rgba(15,43,91,0.08)] ring-1 ring-slate-200/60 transition duration-200 hover:-translate-y-1 hover:shadow-[0_24px_52px_rgba(15,43,91,0.12)] sm:p-8"
              >
                <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${theme.bar}`} />

                <svg
                  aria-hidden="true"
                  viewBox="0 0 180 140"
                  className="pointer-events-none absolute bottom-0 right-0 h-32 w-40 opacity-55"
                >
                  <circle cx="180" cy="145" r="120" fill={theme.arcInner} fillOpacity="0.7" />
                  <circle cx="180" cy="145" r="82" fill={theme.arcOuter} fillOpacity="0.55" />
                </svg>

                <div className="relative z-10 flex items-start justify-between">
                  <div className="relative">
                    <span aria-hidden="true" className={`absolute -right-4 top-1.5 h-12 w-12 rounded-full ${theme.blob}`} />
                    <span className={`relative flex h-14 w-14 items-center justify-center rounded-2xl ${theme.iconWrap}`}>
                      <Icon className="h-6 w-6 stroke-[2.2]" aria-hidden="true" />
                    </span>
                  </div>
                  <div aria-hidden="true" className="grid grid-cols-4 gap-2 pt-1.5">
                    {Array.from({ length: 12 }).map((_, dotIdx) => (
                      <span key={dotIdx} className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} />
                    ))}
                  </div>
                </div>

                <h3 className="relative z-10 mt-6 text-xl font-extrabold text-[#0B1B3B]">{title}</h3>
                <p className="relative z-10 mt-3 min-h-[72px] text-sm leading-6 text-slate-600">{text}</p>
                <ul className="relative z-10 mt-5 space-y-3 border-t border-slate-100 pt-5 text-sm font-medium text-slate-700">
                  {(color === 'blue'
                    ? ['Personal course workspace', 'Lesson and progress tracking', 'Assignments and certificates']
                    : color === 'amber'
                      ? ['Course and lesson organization', 'Learner communication', 'Assignment review and feedback']
                      : ['Course and account management', 'Operational visibility', 'Tools for supporting learners']
                  ).map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${theme.checkBg}`}>
                        <CheckCircle2 className={`h-4 w-4 ${theme.check}`} aria-hidden="true" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>

    <section id="faq" className="relative isolate scroll-mt-24 overflow-hidden bg-gradient-to-b from-white via-[#f9fbff] to-white py-16 sm:py-24">
      <div className="mx-auto max-w-4xl px-5 sm:px-8">
        <div className="text-center">
          <div className="inline-flex items-center justify-center gap-3 sm:gap-5">
            <span aria-hidden="true" className="hidden h-px w-16 bg-gradient-to-r from-transparent to-blue-200 sm:block sm:w-24" />
            <span className="inline-flex items-center gap-2 rounded-full bg-[#e4efff] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#1a56d6] sm:text-xs">
              <span>Good to know</span>
            </span>
            <span aria-hidden="true" className="hidden h-px w-16 bg-gradient-to-l from-transparent to-blue-200 sm:block sm:w-24" />
          </div>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-[#0B1B3B] sm:text-4xl lg:text-[42px]">
            Frequently asked <span className="text-[#0b4fd6]">questions</span>
          </h2>
        </div>
        <div className="mt-10 space-y-3.5">
          {commonQuestions.map(({ question, answer }) => (
            <details
              key={question}
              className="group rounded-2xl border border-slate-200/80 bg-white px-6 py-5 shadow-[0_6px_20px_rgba(15,43,91,0.04)] transition open:border-blue-200 open:shadow-[0_14px_32px_rgba(15,82,214,0.08)] hover:border-blue-200/80"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-left text-base font-bold text-[#0B1B3B] marker:content-none">
                <span>{question}</span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition group-open:rotate-180 group-open:bg-[#e4efff] group-open:text-[#0d50d2]">
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </span>
              </summary>
              <p className="max-w-3xl border-t border-slate-100 pt-3.5 mt-3.5 pr-4 text-sm leading-7 text-slate-600">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>

    <section id="learning" className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-16 sm:px-8 sm:pb-24 lg:px-10">
      <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#081736] via-[#0e3278] to-[#0b68a8] px-6 py-14 text-center text-white shadow-[0_28px_70px_rgba(11,27,59,0.22)] sm:px-12 sm:py-20">
        <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full border-[44px] border-white/5" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-44 -left-16 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute right-1/4 top-0 h-56 w-56 rounded-full bg-blue-400/15 blur-3xl" aria-hidden="true" />
        <div aria-hidden="true" className="pointer-events-none absolute left-8 top-8 hidden grid-cols-4 gap-2 opacity-30 sm:grid">
          {Array.from({ length: 12 }).map((_, idx) => (
            <span key={idx} className="h-1.5 w-1.5 rounded-full bg-blue-200" />
          ))}
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute bottom-8 right-8 hidden grid-cols-4 gap-2 opacity-30 sm:grid">
          {Array.from({ length: 12 }).map((_, idx) => (
            <span key={idx} className="h-1.5 w-1.5 rounded-full bg-emerald-200" />
          ))}
        </div>

        <div className="relative mx-auto max-w-2xl">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-amber-300 shadow-inner ring-1 ring-white/20 backdrop-blur-xs">
            <Play className="h-6 w-6 fill-current" aria-hidden="true" />
          </span>
          <h2 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[42px]">
            Your next step starts here.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-blue-100 sm:text-base">
            Sign in to access your courses, continue learning, and keep your progress moving forward.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <Link
              to="/courses"
              className="group inline-flex items-center justify-center gap-3 rounded-full bg-white py-2.5 pl-7 pr-2.5 text-sm font-extrabold text-[#0B1B3B] shadow-[0_14px_30px_rgba(4,16,45,0.28)] transition hover:-translate-y-0.5 hover:bg-blue-50"
            >
              <span>Explore courses</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#0b4fd6] to-[#1769E8] text-white transition group-hover:translate-x-0.5">
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-7 py-3 text-sm font-bold text-white backdrop-blur-xs transition hover:-translate-y-0.5 hover:bg-white/20"
            >
              Sign in to workspace
            </Link>
          </div>
          <p className="mt-6 text-xs font-medium text-blue-200/90">A focused learning space from Money Krishna Education</p>
        </div>
      </div>
    </section>
    <button
      type="button"
      aria-label="Back to top"
      aria-hidden={!showScrollTop}
      title="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={`fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#0d50d2] to-[#1a66ea] text-white shadow-[0_10px_24px_rgba(13,80,210,0.32)] ring-2 ring-white/80 transition duration-200 hover:-translate-y-1 hover:from-[#093ca3] hover:to-[#0f52d6] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 ${showScrollTop ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}
      tabIndex={showScrollTop ? 0 : -1}
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
    </div>
  );
};
