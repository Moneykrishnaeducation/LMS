import React, { useEffect, useState } from 'react';
import { 
  User as UserIcon, 
  Mail, 
  MapPin, 
  Globe, 
  Calendar, 
  Award, 
  BookOpen, 
  Edit3,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Enrollment, Certificate } from '../../types';

export const StudentProfile: React.FC = () => {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [studyHours, setStudyHours] = useState<number>(0);
  const [completedLessonsCount, setCompletedLessonsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [eList, cList, pData] = await Promise.all([
          api.getEnrollments(),
          api.getCertificates(),
          api.getStudentProgress(),
        ]);
        setEnrollments(eList);
        setCertificates(cList.filter(c => c.status === 'approved' || c.status === 'issued'));
        if (pData?.stats) {
          setStudyHours(pData.stats.study_hours || 0);
          setCompletedLessonsCount(pData.stats.completed_lessons_count || 0);
        }
      } catch (err) {
        console.error('Error loading student profile telemetry:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : '';

  const bio = (user as any)?.bio;
  const address = (user as any)?.address || (user as any)?.city;
  const website = (user as any)?.website || (user as any)?.github;

  return (
    <div className="space-y-8 max-w-4xl pb-12">
      {/* Profile Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="h-32 bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800"></div>
        <div className="px-6 sm:px-8 pb-6 sm:pb-8 pt-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-14 mb-4">
            <div className="flex items-end gap-4">
              {user?.profile_image ? (
                <img
                  src={user.profile_image}
                  alt={user.first_name || user.username}
                  className="w-24 h-24 rounded-2xl object-cover ring-4 ring-white shadow-md bg-white"
                />
              ) : (
                <div className="w-24 h-24 rounded-2xl bg-emerald-100 text-emerald-800 font-black text-2xl flex items-center justify-center ring-4 ring-white shadow-md">
                  {(user?.first_name?.[0] || user?.username?.[0] || 'S').toUpperCase()}
                </div>
              )}
              <div className="mb-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                    {user?.first_name || user?.username} {user?.last_name || ''}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
                    Student
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  @{user?.username}{memberSince ? ` • Member since ${memberSince}` : ''}
                </p>
              </div>
            </div>

            <button
              onClick={() => window.location.href = '/student/settings'}
              className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs flex items-center gap-2 self-start sm:self-auto cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </button>
          </div>

          {bio && (
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl pt-2">
              {bio}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-4 border-t border-slate-100 mt-4">
            {user?.email && (
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>{user.email}</span>
              </div>
            )}
            {address && (
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>{address}</span>
              </div>
            )}
            {website && (
              <div className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-slate-400" />
                <a href={website} target="_blank" rel="noreferrer" className="text-emerald-600 hover:underline">
                  {website}
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Courses Enrolled</span>
          <p className="text-2xl font-black text-slate-900 mt-2">{enrollments.length}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Certificates Earned</span>
          <p className="text-2xl font-black text-slate-900 mt-2">{certificates.length}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Study Hours</span>
          <p className="text-2xl font-black text-slate-900 mt-2">{studyHours} hrs</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Lectures Completed</span>
          <p className="text-2xl font-black text-slate-900 mt-2">{completedLessonsCount}</p>
        </div>
      </div>

      {/* Earned Credentials Section */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-4">
        <h3 className="text-base font-bold text-slate-900">Verified Certifications</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {certificates.map(cert => (
            <div key={cert.id} className="p-4 rounded-2xl bg-amber-50/40 border border-amber-200 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h4 className="font-bold text-slate-900 text-xs">{cert.course_title}</h4>
                <p className="text-[11px] text-slate-500">Issued on {cert.issue_date}</p>
                <p className="text-[10px] font-mono text-emerald-700 font-bold">{cert.certificate_number}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
