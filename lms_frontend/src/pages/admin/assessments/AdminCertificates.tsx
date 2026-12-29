import React, { useState, useEffect } from 'react';
import {
  Award,
  Search,
  ExternalLink,
  CheckCircle,
  XCircle,
  Clock,
  Check,
  X,
  Eye,
  Plus,
  Layers,
  Trash2,
  Edit3,
  BookOpen,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { api } from '../../../services/api';
import { Certificate, CertificateTemplate, Course } from '../../../types';
import { AdminConfirmDialog, AdminMetricGrid, AdminSectionHeader, AdminToast, AdminToastMessage } from '../../../components/admin';
import { CertificatePreviewCard } from '../../../components/course/CertificatePreviewCard';

export const AdminCertificates: React.FC = () => {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [activeTab, setActiveTab] = useState<'certificates' | 'templates'>('certificates');
  const [expandedCourseTitle, setExpandedCourseTitle] = useState<string | null>(null);
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<CertificateTemplate | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<CertificateTemplate | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [tplForm, setTplForm] = useState({
    name: '',
    course: '',
    subtitle: 'Certificate of Completion',
    body_text: 'This is to certify that {student_name} has successfully completed {course_title}.',
    accent_color: '#0f766e',
    background_url: '',
    signatory_name: 'Program Director',
    signatory_title: 'MoneyKrishna Education',
    is_active: true,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Certificate | null>(null);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadCertificates = async () => {
    try {
      const [data, tplList, courseList] = await Promise.all([
        api.getCertificates({ throwOnError: true }),
        api.getCertificateTemplates(),
        api.getCourses().catch(() => []),
      ]);
      const mapped = data.map((c: any) => ({
        ...c,
        id: c.id,
        certificate_number: c.certificate_number || `CERT-${c.id}`,
        student_name: c.student_name || (c.student?.first_name ? `${c.student.first_name} ${c.student.last_name || ''}`.trim() : (c.student?.email || 'N/A')),
        course_title: c.course?.title || c.course_title || 'Untitled Course',
        instructor_name: c.instructor_name || c.course?.instructor_name || 'N/A',
        issue_date: c.issued_at || c.issue_date || new Date().toISOString(),
        verification_url: c.certificate_url || c.verification_url || '',
        grade_percentage: Number(c.grade_percentage) || 0,
        status: (c.status || 'pending') as 'pending' | 'approved' | 'rejected' | 'issued'
      }));
      setCertificates(mapped);
      setTemplates(tplList);
      setCourses(courseList);
    } finally {
      setLoading(false);
    }
  };

  const openCreateTemplate = () => {
    setEditingTemplate(null);
    setTplForm({
      name: '',
      course: '',
      subtitle: 'Certificate of Completion',
      body_text: 'This is to certify that {student_name} has successfully completed {course_title}.',
      accent_color: '#0f766e',
      background_url: '',
      signatory_name: 'Program Director',
      signatory_title: 'MoneyKrishna Education',
      is_active: true,
    });
    setShowTemplateModal(true);
  };

  const openEditTemplate = (tpl: CertificateTemplate) => {
    setEditingTemplate(tpl);
    setTplForm({
      name: tpl.name || '',
      course: tpl.course ? String(tpl.course) : '',
      subtitle: tpl.subtitle || 'Certificate of Completion',
      body_text: tpl.body_text || 'This is to certify that {student_name} has successfully completed {course_title}.',
      accent_color: tpl.accent_color || '#0f766e',
      background_url: tpl.background_url || '',
      signatory_name: tpl.signatory_name || 'Program Director',
      signatory_title: tpl.signatory_title || 'MoneyKrishna Education',
      is_active: tpl.is_active !== false,
    });
    setShowTemplateModal(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplForm.name.trim()) return;
    setSavingTemplate(true);
    try {
      const payload = {
        name: tplForm.name.trim(),
        course: tplForm.course ? Number(tplForm.course) : null,
        subtitle: tplForm.subtitle.trim(),
        body_text: tplForm.body_text.trim(),
        accent_color: tplForm.accent_color || '#0f766e',
        background_url: tplForm.background_url.trim(),
        signatory_name: tplForm.signatory_name.trim(),
        signatory_title: tplForm.signatory_title.trim(),
        is_active: tplForm.is_active,
      };
      if (editingTemplate) {
        await api.updateCertificateTemplate(editingTemplate.id, payload);
        showToast({ type: 'success', message: 'Certificate template updated.' });
      } else {
        await api.createCertificateTemplate(payload);
        showToast({ type: 'success', message: 'Certificate template created.' });
      }
      setShowTemplateModal(false);
      await loadCertificates();
    } catch {
      showToast({ type: 'error', title: 'Save failed', message: 'Could not save certificate template.' });
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (tpl: CertificateTemplate) => {
    const ok = await api.deleteCertificateTemplate(tpl.id);
    if (ok) {
      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
      showToast({ type: 'success', message: 'Template deleted.' });
    }
  };

  useEffect(() => {
    loadCertificates();
  }, []);

  const handleApprove = async (id: number) => {
    setProcessingId(id);
    try {
      await api.approveCertificate(id);
      setCertificates(prev => prev.map(c => c.id === id ? { ...c, status: 'approved' } : c));
      showToast({ type: 'success', message: 'Certificate approved and issued.' });
    } catch {
      showToast({ type: 'error', title: 'Action failed', message: 'Could not approve certificate.' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setProcessingId(rejectTarget.id);
    try {
      await api.rejectCertificate(rejectTarget.id);
      setCertificates(prev => prev.map(c => c.id === rejectTarget.id ? { ...c, status: 'rejected' } : c));
      showToast({ type: 'success', message: `Certificate ${rejectTarget.certificate_number} rejected.` });
      setRejectTarget(null);
    } catch {
      showToast({ type: 'error', title: 'Action failed', message: 'Could not reject certificate.' });
    } finally {
      setProcessingId(null);
    }
  };

  const pendingCount = certificates.filter(c => c.status === 'pending').length;
  const approvedCount = certificates.filter(c => c.status === 'approved' || c.status === 'issued').length;
  const rejectedCount = certificates.filter(c => c.status === 'rejected').length;

  const filtered = certificates.filter(c => {
    const q = (search || '').toLowerCase();
    const matchesSearch = 
      (c.student_name || '').toLowerCase().includes(q) || 
      (c.course_title || '').toLowerCase().includes(q) ||
      (c.certificate_number || '').toLowerCase().includes(q);

    let matchesStatus = true;
    if (statusFilter === 'pending') {
      matchesStatus = c.status === 'pending';
    } else if (statusFilter === 'approved') {
      matchesStatus = c.status === 'approved' || c.status === 'issued';
    } else if (statusFilter === 'rejected') {
      matchesStatus = c.status === 'rejected';
    }

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      {/* Header */}
      <AdminSectionHeader
        eyebrow="Digital credentials"
        title="Certificate approval ledger"
        description="Manage per-course certificate templates, preview student credentials, and verify issued awards."
      />

      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('certificates')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'certificates'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          Issued Certificates ({certificates.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('templates')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'templates'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Course Templates ({templates.length})
        </button>
      </div>

      {activeTab === 'templates' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Per-Course Certificate Templates</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Stored in certificate_templates and automatically applied to student certificates for each course.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateTemplate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New Template
            </button>
          </div>

          {templates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              No certificate templates configured yet. Click "New Template" to create one for a course.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {templates.map((tpl) => (
                <div key={tpl.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-white mb-1.5"
                        style={{ backgroundColor: tpl.accent_color || '#0f766e' }}
                      >
                        {tpl.course_title || 'All Courses (Default)'}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{tpl.name}</h4>
                      <p className="text-xs text-slate-500">{tpl.subtitle || 'Certificate of Completion'}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tpl.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {tpl.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{tpl.body_text}</p>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(tpl)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditTemplate(tpl)}
                      className="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'certificates' && (
        <div className="space-y-6">

      <AdminMetricGrid label="Certificate status filters" metrics={[
        { label: 'All certificates', value: loading ? '—' : certificates.length, detail: 'All records', icon: Award, selected: statusFilter === 'all', onSelect: () => setStatusFilter('all') },
        { label: 'Pending', value: loading ? '—' : pendingCount, detail: 'Awaiting review', icon: Clock, tone: 'amber', selected: statusFilter === 'pending', onSelect: () => setStatusFilter('pending') },
        { label: 'Approved', value: loading ? '—' : approvedCount, detail: 'Issued credentials', icon: CheckCircle, tone: 'teal', selected: statusFilter === 'approved', onSelect: () => setStatusFilter('approved') },
        { label: 'Rejected', value: loading ? '—' : rejectedCount, detail: 'Rejected records', icon: XCircle, tone: 'rose', selected: statusFilter === 'rejected', onSelect: () => setStatusFilter('rejected') },
      ]} />

      {/* Results toolbar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Certificate records</h3>
          <p className="mt-0.5 text-xs text-slate-500" role="status">{filtered.length} matching records</p>
        </div>

        <div className="w-full sm:w-80 relative">
          <input aria-label="Search certificate #, student, course"
            type="text"
            placeholder="Search certificate #, student, course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Mobile Cards */}
        <div className="space-y-3 p-3 lg:hidden">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-400">Loading certificate records...</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No certificates found matching criteria.</p>
          ) : (
            filtered.map((cert) => {
              const isPending = cert.status === 'pending';
              const isApproved = cert.status === 'approved' || cert.status === 'issued';
              const isRejected = cert.status === 'rejected';
              const isProcessing = processingId === cert.id;
              return (
                <article key={cert.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-teal-800">{cert.certificate_number}</p>
                      <h3 className="truncate text-sm font-bold text-slate-900">{cert.student_name}</h3>
                    </div>
                    {isPending && <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">Pending</span>}
                    {isApproved && <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">Approved</span>}
                    {isRejected && <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">Rejected</span>}
                  </div>
                  <p className="truncate text-xs font-medium text-slate-700">{cert.course_title}</p>
                  <p className="text-[11px] text-slate-500">
                    {cert.grade_percentage || 100}% &bull; {cert.issue_date ? new Date(cert.issue_date).toLocaleDateString() : '—'}
                  </p>
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
                    {!isApproved && (
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleApprove(cert.id)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> {isRejected ? 'Re-Approve' : 'Approve'}
                      </button>
                    )}
                    {!isRejected && (
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => setRejectTarget(cert)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" /> {isApproved ? 'Revoke' : 'Reject'}
                      </button>
                    )}
                    {isApproved && (
                      <a
                        href={cert.verification_url || `/certificates/verify/${cert.certificate_number}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-teal-50 px-3 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Verify
                      </a>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Desktop Table: Course-grouped Dropdown List */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Course Program</th>
                <th className="px-6 py-3.5">Certificates</th>
                <th className="px-6 py-3.5">Approved</th>
                <th className="px-6 py-3.5">Pending</th>
                <th className="px-6 py-3.5 text-right">View Recipients</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">Loading certificate records from database...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">No certificates found matching criteria.</td>
                </tr>
              ) : (
                Array.from(
                  filtered.reduce((acc, cert) => {
                    const key = cert.course_title || 'Untitled Course';
                    if (!acc.has(key)) acc.set(key, []);
                    acc.get(key)!.push(cert);
                    return acc;
                  }, new Map<string, Certificate[]>())
                ).map(([courseTitle, groupCerts]) => {
                  const isExpanded = expandedCourseTitle === courseTitle;
                  const approvedInGroup = groupCerts.filter((c) => c.status === 'approved' || c.status === 'issued').length;
                  const pendingInGroup = groupCerts.filter((c) => c.status === 'pending').length;
                  const courseObj = courses.find((c) => c.title === courseTitle);
                  return (
                    <React.Fragment key={courseTitle}>
                      <tr
                        onClick={() => setExpandedCourseTitle(isExpanded ? null : courseTitle)}
                        className={`transition-colors cursor-pointer ${isExpanded ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'}`}
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {courseObj?.thumbnail ? (
                              <img src={courseObj.thumbnail} alt={courseTitle} className="h-10 w-16 shrink-0 rounded-lg border border-slate-200 object-cover" />
                            ) : (
                              <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                                <BookOpen className="h-4 w-4" />
                              </div>
                            )}
                            <div>
                              <p className="font-bold text-slate-900">{courseTitle}</p>
                              <p className="text-[11px] text-slate-400 font-normal">Click to {isExpanded ? 'collapse' : 'expand'} recipients</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-900">{groupCerts.length} Issued</td>
                        <td className="px-6 py-4 font-bold text-emerald-700">{approvedInGroup} Approved</td>
                        <td className="px-6 py-4 font-bold text-amber-700">{pendingInGroup} Pending</td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedCourseTitle(isExpanded ? null : courseTitle);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <span>{isExpanded ? 'Hide' : `Certificates (${groupCerts.length})`}</span>
                            {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={5} className="bg-slate-50/90 px-5 py-4 border-t border-slate-200/80">
                            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                                  <tr>
                                    <th className="px-4 py-3">Certificate Serial</th>
                                    <th className="px-4 py-3">Graduate Recipient</th>
                                    <th className="px-4 py-3">Score</th>
                                    <th className="px-4 py-3">Approval Status</th>
                                    <th className="px-4 py-3">Issued Date</th>
                                    <th className="px-4 py-3 text-right">Admin Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {groupCerts.map((cert) => {
                                    const isPending = cert.status === 'pending';
                                    const isApproved = cert.status === 'approved' || cert.status === 'issued';
                                    const isRejected = cert.status === 'rejected';
                                    const isProcessing = processingId === cert.id;
                                    return (
                                      <tr key={cert.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-4 py-3 font-mono font-bold text-teal-800">{cert.certificate_number}</td>
                                        <td className="px-4 py-3">
                                          <p className="font-bold text-slate-900">{cert.student_name}</p>
                                          <p className="text-[11px] text-slate-400">{cert.instructor_name}</p>
                                        </td>
                                        <td className="px-4 py-3 font-bold text-emerald-600">{cert.grade_percentage || 100}%</td>
                                        <td className="px-4 py-3">
                                          {isPending && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                              <Clock className="w-3 h-3 text-amber-600" />
                                              <span>Pending Review</span>
                                            </span>
                                          )}
                                          {isApproved && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                              <CheckCircle className="w-3 h-3 text-emerald-600" />
                                              <span>Approved & Issued</span>
                                            </span>
                                          )}
                                          {isRejected && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                              <XCircle className="w-3 h-3 text-rose-600" />
                                              <span>Rejected</span>
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-500 text-[11px]">
                                          {cert.issue_date ? new Date(cert.issue_date).toLocaleDateString() : '—'}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                          <div className="flex items-center justify-end gap-2">
                                            {isPending && (
                                              <>
                                                <button onClick={() => handleApprove(cert.id)} disabled={isProcessing} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50">
                                                  <Check className="w-3.5 h-3.5" /><span>Approve</span>
                                                </button>
                                                <button type="button" onClick={() => setRejectTarget(cert)} disabled={isProcessing} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs cursor-pointer disabled:opacity-50">
                                                  <X className="w-3.5 h-3.5" /><span>Reject</span>
                                                </button>
                                              </>
                                            )}
                                            {isApproved && (
                                              <>
                                                <button type="button" onClick={() => setPreviewCert(cert)} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer">
                                                  <Eye className="w-3 h-3" /><span>Preview</span>
                                                </button>
                                                <button type="button" onClick={() => setRejectTarget(cert)} disabled={isProcessing} className="px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 text-[11px] font-semibold cursor-pointer disabled:opacity-50">
                                                  Revoke
                                                </button>
                                                <a href={cert.verification_url || `/certificates/verify/${cert.certificate_number}`} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-[11px] inline-flex items-center gap-1">
                                                  <ExternalLink className="w-3 h-3" /><span>Verify</span>
                                                </a>
                                              </>
                                            )}
                                            {isRejected && (
                                              <button onClick={() => handleApprove(cert.id)} disabled={isProcessing} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs cursor-pointer disabled:opacity-50">
                                                <Check className="w-3.5 h-3.5" /><span>Re-Approve</span>
                                              </button>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      <AdminConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject certificate?"
        description={`Certificate ${rejectTarget?.certificate_number || ''} for ${rejectTarget?.student_name || 'this student'} will be hidden from the student portal.`}
        confirmLabel="Reject certificate"
        loading={Boolean(rejectTarget && processingId === rejectTarget.id)}
        onCancel={() => setRejectTarget(null)}
        onConfirm={handleConfirmReject}
        titleId="reject-cert-confirm-title"
      />
        </div>
      )}

      {/* Preview Certificate / Template Modal */}
      {(previewCert || previewTemplate) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {previewCert ? 'Student Certificate Preview' : `Template Preview: ${previewTemplate?.name}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPreviewCert(null);
                  setPreviewTemplate(null);
                }}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <CertificatePreviewCard
              studentName={previewCert?.student_name || 'Sample Student Name'}
              courseTitle={previewCert?.course_title || previewTemplate?.course_title || 'Sample Course Program'}
              certificateNumber={previewCert?.certificate_number || 'CERT-PREVIEW-001'}
              verificationCode={previewCert?.verification_code}
              issueDate={previewCert?.issue_date}
              template={previewCert?.template_details || previewTemplate}
            />
          </div>
        </div>
      )}

      {/* Create / Edit Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveTemplate}
            className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingTemplate ? 'Edit Certificate Template' : 'New Certificate Template'}
              </h3>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Template Name *</label>
                <input
                  required
                  value={tplForm.name}
                  onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
                  placeholder="e.g. Python Mastery Certificate"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Course</label>
                <select
                  value={tplForm.course}
                  onChange={(e) => setTplForm({ ...tplForm, course: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                >
                  <option value="">All Courses (Default)</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-slate-700">Certificate Subtitle</label>
                <input
                  value={tplForm.subtitle}
                  onChange={(e) => setTplForm({ ...tplForm, subtitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-slate-700">Body Text</label>
                <textarea
                  rows={2}
                  value={tplForm.body_text}
                  onChange={(e) => setTplForm({ ...tplForm, body_text: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Signatory Name</label>
                <input
                  value={tplForm.signatory_name}
                  onChange={(e) => setTplForm({ ...tplForm, signatory_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Signatory Title</label>
                <input
                  value={tplForm.signatory_title}
                  onChange={(e) => setTplForm({ ...tplForm, signatory_title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Accent Color</label>
                <input
                  type="color"
                  value={tplForm.accent_color}
                  onChange={(e) => setTplForm({ ...tplForm, accent_color: e.target.value })}
                  className="w-full h-9 rounded-xl border border-slate-200 bg-slate-50 p-1"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Background Image URL (Optional)</label>
                <input
                  type="url"
                  value={tplForm.background_url}
                  onChange={(e) => setTplForm({ ...tplForm, background_url: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingTemplate}
                className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {savingTemplate ? 'Saving...' : 'Save Template'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
