import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  BookOpen, 
  Award, 
  Video, 
  Clock, 
  ArrowRight, 
  CheckCircle2, 
  Sparkles,
  PlayCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Enrollment, LiveClass, Certificate } from '../../types';
import { CourseCard } from '../../components/course/CourseCard';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [enrList, lcList, certList] = await Promise.all([
          api.getEnrollments(),
          api.getLiveClasses(),
          api.getCertificates(),
        ]);
        setEnrollments(enrList);
        setLiveClasses(lcList.filter(l => l.is_registered));
        setCertificates(certList);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const completedCount = enrollments.filter(e => e.progress_percentage >= 100).length;
  const inProgressCount = enrollments.length - completedCount;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-600 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
        <div className="max-w-2xl space-y-3 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold backdrop-blur">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Student Learning Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Welcome back, {user?.first_name || 'Student'}!
          </h1>
          <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed font-normal">
            You are enrolled in {enrollments.length} program{enrollments.length !== 1 ? 's' : ''}. Keep going to unlock your verifiable certifications!
          </p>
          <div className="pt-2">
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 px-4 py-2 bg-white text-indigo-700 rounded-xl text-xs font-bold hover:bg-indigo-50 shadow-sm transition-all"
            >
              <span>Explore More Courses</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">In Progress</span>
            <BookOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{inProgressCount}</p>
          <span className="text-[11px] text-slate-400">Active coursework</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{completedCount}</p>
          <span className="text-[11px] text-slate-400">100% finished</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Certificates</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{certificates.length}</p>
          <span className="text-[11px] text-slate-400">Verified credentials</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Live Sessions</span>
            <Video className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{liveClasses.length}</p>
          <span className="text-[11px] text-slate-400">Registered workshops</span>
        </div>
      </div>

      {/* Enrolled Courses section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">My Enrolled Courses</h2>
            <p className="text-xs text-slate-500">Pick up right where you left off</p>
          </div>
          <Link to="/courses" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
            Browse Catalog
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2].map(i => <div key={i} className="h-64 bg-slate-200 rounded-2xl animate-pulse"></div>)}
          </div>
        ) : enrollments.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-3">
            <p className="text-xs text-slate-500">You haven't enrolled in any courses yet.</p>
            <Link to="/courses" className="inline-block px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold">
              Browse Courses
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {enrollments.filter(enr => Boolean(enr.course)).map((enr) => (
              <CourseCard
                key={enr.id}
                course={enr.course}
                isEnrolled={true}
                progress={enr.progress_percentage}
              />
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Live Sessions Registered */}
      {liveClasses.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Registered Live Workshops</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {liveClasses.map((lc) => (
              <div key={lc.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 uppercase">
                    {lc.meeting_provider}
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm mt-1">{lc.title}</h4>
                  <p className="text-xs text-slate-500">{lc.course_title}</p>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Scheduled: {new Date(lc.scheduled_start).toLocaleString()}
                  </p>
                </div>
                <a
                  href={lc.meeting_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-sm shrink-0 flex items-center gap-1.5"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Join Call</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
