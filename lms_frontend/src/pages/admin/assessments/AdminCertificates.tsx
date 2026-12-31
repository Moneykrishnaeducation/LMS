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
  ArrowRight,
  ChevronRight,
  ChevronDown,
  Hash,
  BookOpen,
  Calendar,
  SlidersHorizontal,
  Users
} from 'lucide-react';
import { api } from '../../../services/api';
import { Certificate, CertificateTemplate, Course } from '../../../types';
import { AdminConfirmDialog, AdminToast, AdminToastMessage } from '../../../components/admin';
import { CertificatePreviewCard } from '../../../components/course/CertificatePreviewCard';
import { CertificatePreviewDialog } from '../../../components/course/CertificatePreviewDialog';
import { certificateVerificationPath } from '../../../utils/certificateVerification';

export const AdminCertificates: React.FC = () => {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [activeTab, setActiveTab] = useState<'certificates' | 'templates'>('certificates');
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
  const [deleteTemplateTarget, setDeleteTemplateTarget] = useState<CertificateTemplate | null>(null);
  const [deletingTemplate, setDeletingTemplate] = useState(false);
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

  const handleConfirmDeleteTemplate = async () => {
    if (!deleteTemplateTarget || deletingTemplate) return;
    setDeletingTemplate(true);
    try {
      const ok = await api.deleteCertificateTemplate(deleteTemplateTarget.id);
      if (ok) {
        setTemplates((prev) => prev.filter((t) => t.id !== deleteTemplateTarget.id));
        setDeleteTemplateTarget(null);
        showToast({ type: 'success', message: 'Template deleted.' });
      } else {
        showToast({ type: 'error', title: 'Delete failed', message: 'Could not delete certificate template.' });
      }
    } finally {
      setDeletingTemplate(false);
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
      <header className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08683a]">
            <span aria-hidden="true" className="inline-block h-3.5 w-1 rounded-full bg-[#0a6d3e]" />
            <span>Digital credentials</span>
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-[30px] sm:leading-tight">
            Certificate approval ledger
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600 sm:text-sm">
            Manage per-course certificate templates, preview student credentials, and verify issued awards.
          </p>
        </div>
        <p className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3 py-1 text-xs font-bold text-[#08683a] sm:self-center" role="status">
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${loading ? 'animate-pulse bg-amber-500' : 'bg-emerald-500'}`} />
          <span>{loading ? 'Loading…' : `${certificates.length} ${certificates.length === 1 ? 'certificate' : 'certificates'}`}</span>
        </p>
      </header>

      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-emerald-100/90 bg-white p-1.5 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] sm:inline-flex sm:w-auto sm:gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('certificates')}
          className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all cursor-pointer sm:px-5 ${
            activeTab === 'certificates'
              ? 'bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)]'
              : 'text-slate-700 hover:bg-emerald-50 hover:text-[#075832]'
          }`}
        >
          <Award className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Issued ({certificates.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('templates')}
          className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all cursor-pointer sm:px-5 ${
            activeTab === 'templates'
              ? 'bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)]'
              : 'text-slate-700 hover:bg-emerald-50 hover:text-[#075832]'
          }`}
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Templates ({templates.length})</span>
        </button>
      </div>

      {activeTab === 'templates' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-emerald-100/90 bg-white p-4 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <span aria-hidden="true" className="inline-block h-3.5 w-1 rounded-full bg-[#0a6d3e]" />
                <span>Per-Course Certificate Templates</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Automatically applied to student certificates issued for each course.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateTemplate}
              className="inline-flex min-h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-5 text-xs font-bold text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] cursor-pointer sm:w-auto"
            >
              <Plus className="h-4 w-4" /> New Template
            </button>
          </div>

          {templates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-200 bg-white p-10 text-center text-xs font-medium text-slate-500">
              No certificate templates configured yet. Click &ldquo;New Template&rdquo; to create one for a course.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {templates.map((tpl) => (
                <div key={tpl.id} className="space-y-3 rounded-2xl border border-emerald-100/90 bg-white p-5 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] transition hover:border-emerald-200">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span
                        className="mb-1.5 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: tpl.accent_color || '#0a6d3e' }}
                      >
                        {tpl.course_title || 'All Courses (Default)'}
                      </span>
                      <h4 className="truncate text-sm font-extrabold text-slate-900">{tpl.name}</h4>
                      <p className="truncate text-xs text-slate-500">{tpl.subtitle || 'Certificate of Completion'}</p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${tpl.is_active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                      {tpl.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-xs text-slate-600">{tpl.body_text}</p>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-emerald-100/80 pt-3">
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(tpl)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#08683a] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditTemplate(tpl)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-bold text-[#075832] transition hover:bg-emerald-100 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTemplateTarget(tpl)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 text-[11px] font-bold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'certificates' && (
        <div className="space-y-5">

      {/* Wavy clickable KPI filter cards */}
      <div aria-label="Certificate status filters" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`relative flex min-h-[100px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border px-4 py-3.5 text-left transition cursor-pointer ${
            statusFilter === 'all'
              ? 'border-[#0a6d3e] ring-2 ring-[#0a6d3e]/20 shadow-[0_8px_20px_-8px_rgba(4,79,43,0.28)]'
              : 'border-emerald-100/90 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.14)] hover:border-emerald-300'
          }`}
          style={{ background: 'linear-gradient(135deg, #f3fcf7 0%, #ffffff 55%, #dff6e8 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C65 78, 120 26, 220 12 L220 90 Z" fill="#9de5be" opacity="0.45" />
            <path d="M45 90 C105 70, 155 42, 220 38 L220 90 Z" fill="#5bd193" opacity="0.32" />
          </svg>
          <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100/90 text-[#0c9452] shadow-inner">
            <Award aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">All Certificates</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight text-slate-950">{loading ? '—' : certificates.length}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">All records</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`relative flex min-h-[100px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border px-4 py-3.5 text-left transition cursor-pointer ${
            statusFilter === 'pending'
              ? 'border-amber-500 ring-2 ring-amber-400/25 shadow-[0_8px_20px_-8px_rgba(180,83,9,0.22)]'
              : 'border-amber-100/90 shadow-[0_4px_16px_-6px_rgba(180,83,9,0.12)] hover:border-amber-300'
          }`}
          style={{ background: 'linear-gradient(135deg, #fffdf5 0%, #ffffff 55%, #fef1d3 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C70 72, 130 34, 220 18 L220 90 Z" fill="#fcd34d" opacity="0.34" />
            <path d="M55 90 C115 68, 165 44, 220 42 L220 90 Z" fill="#f59e0b" opacity="0.2" />
          </svg>
          <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100/90 text-amber-700 shadow-inner">
            <Clock aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Pending</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight text-amber-700">{loading ? '—' : pendingCount}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Awaiting review</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-200/80 bg-white/90 text-amber-700 shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('approved')}
          className={`relative flex min-h-[100px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border px-4 py-3.5 text-left transition cursor-pointer ${
            statusFilter === 'approved'
              ? 'border-[#0a6d3e] ring-2 ring-[#0a6d3e]/20 shadow-[0_8px_20px_-8px_rgba(4,79,43,0.28)]'
              : 'border-emerald-200/80 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.16)] hover:border-emerald-300'
          }`}
          style={{ background: 'linear-gradient(135deg, #ecfbf1 0%, #f8fef9 48%, #c9efd2 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-44">
            <path d="M0 90 C60 66, 125 22, 220 10 L220 90 Z" fill="#84dd9b" opacity="0.48" />
            <path d="M50 90 C110 64, 160 40, 220 34 L220 90 Z" fill="#46c26e" opacity="0.28" />
          </svg>
          <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100/95 text-[#08683a] shadow-inner">
            <CheckCircle aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Approved</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight text-slate-950">{loading ? '—' : approvedCount}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Issued credentials</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('rejected')}
          className={`relative flex min-h-[100px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border px-4 py-3.5 text-left transition cursor-pointer ${
            statusFilter === 'rejected'
              ? 'border-rose-500 ring-2 ring-rose-400/25 shadow-[0_8px_20px_-8px_rgba(190,18,60,0.22)]'
              : 'border-rose-100/90 shadow-[0_4px_16px_-6px_rgba(190,18,60,0.1)] hover:border-rose-300'
          }`}
          style={{ background: 'linear-gradient(135deg, #fff5f6 0%, #ffffff 55%, #fde2e5 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C65 74, 128 28, 220 14 L220 90 Z" fill="#fda4af" opacity="0.35" />
            <path d="M50 90 C115 68, 162 44, 220 40 L220 90 Z" fill="#f43f5e" opacity="0.16" />
          </svg>
          <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-100/90 text-rose-600 shadow-inner">
            <XCircle aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Rejected</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight text-rose-700">{loading ? '—' : rejectedCount}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Rejected records</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-rose-200/80 bg-white/90 text-rose-600 shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </button>
      </div>

      {/* Results toolbar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-emerald-100/90 bg-white p-3.5 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] sm:flex-row sm:items-center sm:p-4">
        <div className="flex items-center justify-between gap-2 sm:block">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <span aria-hidden="true" className="inline-block h-3.5 w-1 rounded-full bg-[#0a6d3e]" />
            <span>Certificate records</span>
          </h3>
          <p className="text-xs font-semibold text-[#08683a] sm:mt-0.5" role="status">
            {filtered.length} matching {filtered.length === 1 ? 'record' : 'records'}
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <input
            aria-label="Search certificate #, student, course"
            type="search"
            placeholder="Search certificate #, student, course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-10 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-9 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
          />
          <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0c7a45]/70" />
        </div>
      </div>

      {/* Table (all screen sizes including mobile) */}
      <div className="overflow-hidden rounded-2xl border border-emerald-100/90 bg-white shadow-[0_8px_28px_-12px_rgba(4,79,43,0.16)]">
        <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-semibold text-[#08683a] lg:hidden">
          <span>Swipe horizontally to view all columns</span>
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        </div>

        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-emerald-200/80 bg-gradient-to-r from-[#e7f6ee] via-[#f1fbf5] to-[#e1f3e9] text-[10.5px] font-extrabold uppercase tracking-[0.09em] text-[#075832]">
              <tr>
                <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                  <span className="inline-flex items-center gap-1.5">
                    <Hash aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                    <span>Serial</span>
                  </span>
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                  <span className="inline-flex items-center gap-1.5">
                    <Users aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                    <span>Recipient</span>
                  </span>
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                    <span>Curriculum</span>
                  </span>
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Score</th>
                <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Status</th>
                <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                    <span>Issued</span>
                  </span>
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <SlidersHorizontal aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                    <span>Actions</span>
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-100/70 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-500">Loading certificate records...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-500">No certificates found matching criteria.</td>
                </tr>
              ) : (
                filtered.map((cert) => {
                  const isPending = cert.status === 'pending';
                  const isApproved = cert.status === 'approved' || cert.status === 'issued';
                  const isRejected = cert.status === 'rejected';
                  const isProcessing = processingId === cert.id;
                  return (
                    <tr key={cert.id} className="align-middle odd:bg-white even:bg-[#fafdfb] transition-colors hover:bg-[#eef9f2]">
                      <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                        <span className="inline-flex rounded-lg border border-emerald-200/70 bg-emerald-50/70 px-2 py-1 font-mono text-[10px] font-bold text-[#075832]">
                          {cert.certificate_number}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 sm:px-5">
                        <p className="font-bold text-slate-900">{cert.student_name}</p>
                        <p className="text-[11px] text-slate-500">{cert.instructor_name}</p>
                      </td>

                      <td className="max-w-xs truncate px-4 py-3.5 font-bold text-slate-800 sm:px-5">
                        {cert.course_title}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 font-extrabold text-emerald-700 sm:px-5">
                        {cert.grade_percentage || 100}%
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                        {isPending && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">
                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                            <span>Pending</span>
                          </span>
                        )}
                        {isApproved && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            <span>Approved</span>
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-800">
                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            <span>Rejected</span>
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-[11px] text-slate-600 sm:px-5">
                        {cert.issue_date ? new Date(cert.issue_date).toLocaleDateString() : '—'}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewCert(cert)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#08683a] cursor-pointer"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" /> Preview
                          </button>
                          {isPending && (
                            <>
                              <button
                                onClick={() => handleApprove(cert.id)}
                                disabled={isProcessing}
                                className="inline-flex min-h-8 items-center gap-1 rounded-full bg-gradient-to-r from-[#0c7a45] to-[#055830] px-3 text-[10px] font-bold text-white shadow-xs transition hover:from-[#0e8a4e] hover:to-[#066638] cursor-pointer disabled:opacity-50"
                                title="Approve & Publish to Student"
                              >
                                <Check className="h-3 w-3" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectTarget(cert)}
                                disabled={isProcessing}
                                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 transition hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                                title="Reject Certificate"
                              >
                                <X className="h-3 w-3" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}

                          {isApproved && (
                            <>
                              <button
                                type="button"
                                onClick={() => setRejectTarget(cert)}
                                disabled={isProcessing}
                                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 transition hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                                title="Revoke / Reject Certificate"
                              >
                                <X className="h-3 w-3" />
                                <span>Revoke</span>
                              </button>
                              <a
                                href={certificateVerificationPath(cert)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 text-[10px] font-bold text-[#075832] transition hover:bg-emerald-100"
                              >
                                <ExternalLink className="h-3 w-3" />
                                <span>Verify</span>
                              </a>
                            </>
                          )}

                          {isRejected && (
                            <button
                              onClick={() => handleApprove(cert.id)}
                              disabled={isProcessing}
                              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-gradient-to-r from-[#0c7a45] to-[#055830] px-3 text-[10px] font-bold text-white shadow-xs transition hover:from-[#0e8a4e] hover:to-[#066638] cursor-pointer disabled:opacity-50"
                              title="Re-approve Certificate"
                            >
                              <Check className="h-3 w-3" />
                              <span>Re-Approve</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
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

      <AdminConfirmDialog
        open={Boolean(deleteTemplateTarget)}
        title="Delete certificate template?"
        description={`Template "${deleteTemplateTarget?.name || ''}" will be permanently removed.`}
        confirmLabel="Delete template"
        loading={deletingTemplate}
        onCancel={() => !deletingTemplate && setDeleteTemplateTarget(null)}
        onConfirm={handleConfirmDeleteTemplate}
        titleId="delete-template-confirm-title"
      />

      {/* Preview Certificate / Template Modal */}
      {(previewCert || previewTemplate) && (
        <CertificatePreviewDialog
          title={previewCert ? 'Certificate preview' : `Template preview: ${previewTemplate?.name}`}
          description={previewCert ? `${previewCert.student_name} · ${previewCert.course_title}` : 'Sample certificate artwork and template details'}
          onDismiss={() => { setPreviewCert(null); setPreviewTemplate(null); }}
        >
            <CertificatePreviewCard
              studentName={previewCert?.student_name || 'Sample Student Name'}
              courseTitle={previewCert?.course_title || previewTemplate?.course_title || 'Sample Course Program'}
              certificateNumber={previewCert?.certificate_number || 'CERT-PREVIEW-001'}
              verificationCode={previewCert?.verification_code}
              verificationUrl={previewCert?.verification_url}
              issueDate={previewCert?.issue_date}
              gradePercentage={previewCert?.grade_percentage}
              template={previewCert?.template_details || previewTemplate}
            />
        </CertificatePreviewDialog>
      )}

      {/* Create / Edit Template Modal */}
      {showTemplateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4 lms-fade-in"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingTemplate) setShowTemplateModal(false);
          }}
        >
          <form
            onSubmit={handleSaveTemplate}
            className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-2xl sm:rounded-3xl lms-scale-in"
          >
            <header
              className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-200/70 px-5 py-4 sm:px-6"
              style={{
                background: 'linear-gradient(115deg, #e3f7eb 0%, #f1fbf5 48%, #b9e8cc 78%, #1c9159 100%)',
              }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-white/80 bg-gradient-to-br from-[#0c7a45] to-[#044f2b] text-white shadow-md">
                  <Award className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#08683a]">Certificate Design</p>
                  <h3 className="truncate text-base font-extrabold tracking-tight text-slate-950">
                    {editingTemplate ? 'Edit Certificate Template' : 'New Certificate Template'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                disabled={savingTemplate}
                onClick={() => setShowTemplateModal(false)}
                aria-label="Close template modal"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/85 text-slate-700 shadow-sm transition hover:bg-white hover:text-slate-950 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Template Name *</label>
                  <input
                    required
                    value={tplForm.name}
                    onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
                    placeholder="e.g. Python Mastery Certificate"
                    className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Course</label>
                  <div className="relative">
                    <select
                      value={tplForm.course}
                      onChange={(e) => setTplForm({ ...tplForm, course: e.target.value })}
                      className="h-11 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-3.5 pr-9 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15 cursor-pointer"
                    >
                      <option value="">All Courses (Default)</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#08683a]/70" />
                  </div>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Certificate Subtitle</label>
                  <input
                    value={tplForm.subtitle}
                    onChange={(e) => setTplForm({ ...tplForm, subtitle: e.target.value })}
                    className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Body Text</label>
                  <textarea
                    rows={2}
                    value={tplForm.body_text}
                    onChange={(e) => setTplForm({ ...tplForm, body_text: e.target.value })}
                    className="w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Signatory Name</label>
                  <input
                    value={tplForm.signatory_name}
                    onChange={(e) => setTplForm({ ...tplForm, signatory_name: e.target.value })}
                    className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Signatory Title</label>
                  <input
                    value={tplForm.signatory_title}
                    onChange={(e) => setTplForm({ ...tplForm, signatory_title: e.target.value })}
                    className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Accent Color</label>
                  <input
                    type="color"
                    value={tplForm.accent_color}
                    onChange={(e) => setTplForm({ ...tplForm, accent_color: e.target.value })}
                    className="h-11 w-full cursor-pointer rounded-xl border border-emerald-100 bg-[#f7fbf9] p-1"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Background Image URL</label>
                  <input
                    type="url"
                    value={tplForm.background_url}
                    onChange={(e) => setTplForm({ ...tplForm, background_url: e.target.value })}
                    placeholder="https://..."
                    className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                </div>
              </div>
            </div>

            <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-emerald-100 bg-gradient-to-r from-[#f8fcfa] via-white to-[#f4faf6] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-6">
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingTemplate}
                className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-6 text-xs font-bold text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] cursor-pointer disabled:opacity-50 sm:w-auto"
              >
                {savingTemplate ? 'Saving…' : 'Save Template'}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
};
