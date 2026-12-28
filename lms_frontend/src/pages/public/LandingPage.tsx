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
  MessageCircle,
  Play,
  Sparkles,
  Target,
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
    <section id="about" className="relative isolate scroll-mt-24 bg-[#F6F9FF]">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-24 -top-36 h-[28rem] w-[28rem] rounded-full bg-blue-200/45 blur-3xl" />
        <div className="absolute -right-24 top-28 h-[25rem] w-[25rem] rounded-full bg-amber-100/70 blur-3xl" />
        <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-white to-transparent" />
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 pb-24 pt-14 sm:px-8 sm:pb-28 sm:pt-20 lg:grid-cols-2 lg:gap-12 lg:px-10 lg:pb-32 lg:pt-24">
        <div className="relative z-10 mx-auto max-w-2xl text-center lg:mx-0 lg:text-left">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/85 px-4 py-2 text-xs font-semibold text-[#1746A2] shadow-sm sm:text-sm">
            <Sparkles className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <span>Money Krishna Education</span>
          </div>
          <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-[#0B1B3B] sm:text-5xl lg:text-6xl">
            Learn with purpose.
            <span className="mt-2 block text-[#1769E8]">Grow with confidence.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8 lg:mx-0">
            Build practical skills through guided courses, hands-on practice, and a learning experience designed to keep you moving forward.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
            <Link
              to="/courses"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1769E8] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-[#0F57C9]"
            >
              Browse courses
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#platform"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white/80 px-7 py-3.5 text-sm font-bold text-[#0B1B3B] transition hover:border-blue-200 hover:bg-white"
            >
              Explore the platform
              <ArrowDown className="h-4 w-4" />
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500 lg:justify-start">
            <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-600" />Learn at your pace</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-600" />Practice as you go</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-600" />Track your progress</span>
          </div>
        </div>

        <div className="relative mx-auto flex min-h-[340px] w-full max-w-[530px] items-center justify-center sm:min-h-[440px]">
          <div className="absolute left-1/2 top-1/2 h-[270px] w-[270px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5B82E] sm:h-[370px] sm:w-[370px]" />
          <div className="absolute left-1/2 top-1/2 h-[310px] w-[310px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-200/80 sm:h-[430px] sm:w-[430px]" />
          <img
            src="/hero-student.png"
            alt="Student ready to learn with Money Krishna Education"
            className="relative z-10 max-h-[370px] w-auto max-w-[85%] object-contain drop-shadow-[0_20px_28px_rgba(11,27,59,0.16)] sm:max-h-[475px]"
          />
          <div className="absolute left-0 top-10 z-20 flex max-w-[calc(100%-0.5rem)] items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3 shadow-xl shadow-blue-950/10 sm:left-1 sm:top-16 sm:p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BookOpen className="h-5 w-5" aria-hidden="true" /></span>
            <span className="min-w-0"><span className="block text-xs font-bold text-[#0B1B3B] sm:text-sm">Guided courses</span><span className="mt-0.5 block text-[11px] text-slate-500">One step at a time</span></span>
          </div>
          <div className="absolute bottom-9 right-0 z-20 flex max-w-[calc(100%-0.5rem)] items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3 shadow-xl shadow-blue-950/10 sm:bottom-14 sm:right-0 sm:p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Target className="h-5 w-5" aria-hidden="true" /></span>
            <span className="min-w-0"><span className="block text-xs font-bold text-[#0B1B3B] sm:text-sm">Your progress</span><span className="mt-0.5 block text-[11px] text-slate-500">A record of every milestone</span></span>
          </div>
          <div className="absolute right-8 top-7 z-0 hidden h-20 w-20 rounded-3xl border-2 border-dashed border-blue-300 sm:block" />
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-12 overflow-hidden" aria-hidden="true">
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="h-full w-full">
          <path d="M0 42C220 75 380 18 620 40C860 62 1080 68 1440 22V80H0V42Z" fill="white" />
        </svg>
      </div>
    </section>

    <section id="platform" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#1769E8]">A better way to learn</p>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1B3B] sm:text-4xl">Everything you need to keep growing</h2>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
          Bring lessons, practice, feedback, and progress together in one learning space.
        </p>
      </div>
      <div className="mt-11 grid gap-5 md:grid-cols-3 lg:gap-6">
        {featureCards.map(({ icon: Icon, eyebrow, title, description, tone }) => {
          const toneClasses = tone === 'amber'
            ? 'bg-amber-50 text-amber-700 ring-amber-100'
            : tone === 'green'
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-100'
              : 'bg-blue-50 text-blue-700 ring-blue-100';
          return (
            <article key={title} className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_12px_32px_rgba(15,23,42,0.04)] transition hover:-translate-y-1 hover:shadow-[0_20px_42px_rgba(15,23,42,0.09)] sm:p-7">
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${toneClasses}`}><Icon className="h-5 w-5" /></div>
              <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{eyebrow}</p>
              <h3 className="mt-2 text-xl font-bold leading-snug text-[#0B1B3B]">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
              <Link to="/courses" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#1769E8] transition group-hover:gap-3">
                Get started <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          );
        })}
      </div>
    </section>

    <section id="features" className="scroll-mt-24 bg-[#F7F9FC] py-16 sm:py-20">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20 lg:px-10">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3.5 py-1.5 text-xs font-bold text-[#1746A2]">
            <Layers3 className="h-4 w-4" /> One connected learning journey
          </div>
          <h2 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-[#0B1B3B] sm:text-4xl">From your first lesson to your next achievement</h2>
          <p className="mt-5 text-sm leading-7 text-slate-600 sm:text-base">
            Make progress in small, meaningful steps. Your course materials, practice activities, and learning milestones stay together as you build new skills.
          </p>
          <Link to="/login" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#0B1B3B] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#163673]">
            Sign in to continue <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="rounded-[2rem] border border-blue-100 bg-white p-5 shadow-[0_22px_60px_rgba(11,27,59,0.08)] sm:p-8">
          <div className="flex items-center justify-between border-b border-slate-100 pb-5">
            <div><p className="text-xs font-semibold text-slate-400">YOUR LEARNING TOOLKIT</p><h3 className="mt-1 text-lg font-bold text-[#0B1B3B]">Learn, practice, grow</h3></div>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"><GraduationCap className="h-5 w-5" /></div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {learningTools.map(({ icon: Icon, label }, index) => (
              <div key={label} className="flex min-h-[102px] items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${index % 2 === 0 ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}><Icon className="h-5 w-5" /></span>
                <span><span className="block text-sm font-bold text-[#0B1B3B]">{label}</span><span className="mt-1 block text-xs leading-5 text-slate-500">Built into your course experience.</span></span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-[#F2F7FF] p-4 text-sm text-[#1746A2]">
            <MessageCircle className="h-5 w-5 shrink-0" />
            <span>Stay connected with instructors and your learning community.</span>
          </div>
        </div>
      </div>
    </section>

    <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#1769E8]">Your learning journey</p>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1B3B] sm:text-4xl">A simple way to keep moving forward</h2>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">From picking a goal to seeing what you have achieved, your learning stays organized in one place.</p>
      </div>
      <div className="relative mt-11 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="absolute left-[12%] right-[12%] top-7 hidden border-t-2 border-dashed border-blue-100 lg:block" aria-hidden="true" />
        {learningSteps.map((step) => (
          <article key={step.number} className="relative rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_10px_28px_rgba(15,23,42,0.035)] sm:p-6">
            <span className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-white bg-blue-50 text-sm font-extrabold text-[#1769E8] shadow-sm">{step.number}</span>
            <h3 className="mt-5 text-base font-bold text-[#0B1B3B]">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p>
          </article>
        ))}
      </div>
      <div className="mt-8 text-center">
        <Link to="/courses" className="inline-flex items-center gap-2 text-sm font-bold text-[#1769E8] hover:text-blue-800">
          Explore available courses <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>

    <section id="audiences" className="scroll-mt-24 bg-[#F7F9FC] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#1769E8]">One platform, connected roles</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1B3B] sm:text-4xl">Made for the people behind learning</h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-slate-600">A learning management system should make it easier to deliver courses and easier to take them.</p>
        </div>
        <div className="mt-9 grid gap-5 lg:grid-cols-3">
          {lmsRoles.map(({ icon: Icon, title, text, color }) => {
            const palette = color === 'amber'
              ? 'bg-amber-50 text-amber-700 ring-amber-100'
              : color === 'green'
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-100'
                : 'bg-blue-50 text-blue-700 ring-blue-100';
            return (
              <article key={title} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${palette}`}><Icon className="h-5 w-5" /></span>
                <h3 className="mt-5 text-xl font-bold text-[#0B1B3B]">{title}</h3>
                <p className="mt-3 min-h-[72px] text-sm leading-6 text-slate-600">{text}</p>
                <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-5 text-sm text-slate-600">
                  {(color === 'blue'
                    ? ['Personal course workspace', 'Lesson and progress tracking', 'Assignments and certificates']
                    : color === 'amber'
                      ? ['Course and lesson organization', 'Learner communication', 'Assignment review and feedback']
                      : ['Course and account management', 'Operational visibility', 'Tools for supporting learners']
                  ).map((item) => <li key={item} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{item}</li>)}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>

    <section id="faq" className="mx-auto max-w-4xl scroll-mt-24 px-5 py-16 sm:px-8 sm:py-20">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#1769E8]">Good to know</p>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1B3B] sm:text-4xl">Frequently asked questions</h2>
      </div>
      <div className="mt-9 divide-y divide-slate-200 border-y border-slate-200">
        {commonQuestions.map(({ question, answer }) => (
          <details key={question} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-left text-base font-bold text-[#0B1B3B] marker:content-none">
              {question}
              <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180 group-open:text-[#1769E8]" aria-hidden="true" />
            </summary>
            <p className="max-w-3xl pt-3 pr-8 text-sm leading-7 text-slate-600">{answer}</p>
          </details>
        ))}
      </div>
    </section>

    <section id="learning" className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-16 sm:px-8 sm:pb-20 lg:px-10">
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0B1B3B] via-[#102D62] to-[#1769E8] px-6 py-12 text-center text-white sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute -right-20 -top-32 h-72 w-72 rounded-full border-[40px] border-white/5" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-44 -left-16 h-80 w-80 rounded-full bg-blue-400/10 blur-2xl" aria-hidden="true" />
        <div className="relative mx-auto max-w-2xl">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-amber-300 ring-1 ring-white/15"><Play className="h-5 w-5 fill-current" /></span>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">Your next step starts here.</h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-blue-100 sm:text-base">
            Sign in to access your courses, continue learning, and keep your progress moving forward.
          </p>
          <Link to="/courses" className="mt-7 inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-extrabold text-[#0B1B3B] shadow-lg transition hover:-translate-y-0.5 hover:bg-blue-50">
            Explore courses <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="mt-5 text-xs text-blue-200">A focused learning space from Money Krishna Education</p>
        </div>
      </div>
    </section>
    <button
      type="button"
      aria-label="Back to top"
      aria-hidden={!showScrollTop}
      title="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={`fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#1769E8] text-white shadow-lg shadow-blue-900/20 transition duration-200 hover:-translate-y-1 hover:bg-[#0B1B3B] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 ${showScrollTop ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}
      tabIndex={showScrollTop ? 0 : -1}
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
    </div>
  );
};
