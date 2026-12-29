import React, { useState, useEffect } from 'react';
import {
  FileText,
  Search,
  Plus,
  Edit2,
  Trash2,
  Globe,
  Info,
  Loader2,
} from 'lucide-react';
import { api, apiClient } from '../../../services/api';
import { CMSPage } from '../../../types';
import {
  AdminConfirmDialog,
  AdminModal,
  AdminSectionHeader,
  AdminToast,
  AdminToastMessage,
} from '../../../components/admin';

export const AdminCMS: React.FC = () => {
  const [pages, setPages] = useState<CMSPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [endpointUnavailable, setEndpointUnavailable] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [activePage, setActivePage] = useState<CMSPage | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingPage, setDeletingPage] = useState<CMSPage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);
  const [pageForm, setPageForm] = useState({
    title: '',
    slug: '',
    is_published: true,
    content: '',
  });

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadPages = async () => {
    setLoading(true);
    setEndpointUnavailable(false);
    setLoadError(false);
    try {
      const res = await apiClient.get('/admin/cms/website-pages/');
      const raw = res.data;
      if (typeof raw === 'string' && raw.trim().startsWith('<')) {
        setPages([]);
        setEndpointUnavailable(true);
        return;
      }
      const data = Array.isArray(raw)
        ? raw.filter((item: any) => item != null && typeof item === 'object')
        : raw && typeof raw === 'object' && Array.isArray(raw.results)
          ? raw.results.filter((item: any) => item != null && typeof item === 'object')
          : [];
      const mapped = data.map((p: any) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        is_published: p.is_published ?? p.status === 'published',
        content: p.content ?? p.page_content ?? {},
        last_updated: p.updated_at ? new Date(p.updated_at).toLocaleDateString() : '—',
        views: p.views || 0,
      }));
      setPages(mapped);
    } catch (err: any) {
      setPages([]);
      if (err?.response?.status === 404) {
        setEndpointUnavailable(true);
      } else {
        setLoadError(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPages();
  }, []);

  const handleTogglePublish = async (id: number) => {
    const page = pages.find((p) => p.id === id);
    if (!page) return;
    const newStatus = !page.is_published;
    try {
      const updated = await api.updateCMSPage(id, { is_published: newStatus } as any);
      if (!updated) {
        showToast({ type: 'error', title: 'Update failed', message: 'Could not change page status.' });
        return;
      }
      setPages((prev) => prev.map((p) => (p.id === id ? { ...p, is_published: newStatus } : p)));
      showToast({ type: 'success', message: `"${page.title}" marked as ${newStatus ? 'Published' : 'Draft'}.` });
    } catch {
      showToast({ type: 'error', title: 'Update failed', message: 'Unable to update page status.' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPage || deleting) return;
    setDeleting(true);
    try {
      const deleted = await api.deleteCMSPage(deletingPage.id);
      if (!deleted) {
        showToast({ type: 'error', title: 'Delete failed', message: 'Could not delete this CMS page.' });
        return;
      }
      setPages((prev) => prev.filter((p) => p.id !== deletingPage.id));
      showToast({ type: 'success', message: `Deleted "${deletingPage.title}".` });
      setDeletingPage(null);
    } catch {
      showToast({ type: 'error', title: 'Delete failed', message: 'Unable to delete this CMS page.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenEdit = (page?: CMSPage) => {
    if (page) {
      setActivePage(page);
      setPageForm({
        title: page.title,
        slug: page.slug,
        is_published: page.is_published,
        content: (typeof page.content === 'string' ? page.content : (page as any).content?.body) || '',
      });
    } else {
      setActivePage(null);
      setPageForm({
        title: '',
        slug: '',
        is_published: true,
        content: '',
      });
    }
    setShowEditModal(true);
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pageForm.title.trim() || saving) return;

    setSaving(true);
    try {
      const payload = {
        title: pageForm.title.trim(),
        slug: pageForm.slug.trim() || pageForm.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        content: { body: pageForm.content },
        is_published: pageForm.is_published,
      } as any;
      const saved = activePage
        ? await api.updateCMSPage(activePage.id, payload)
        : await api.createCMSPage(payload);
      if (!saved) {
        showToast({ type: 'error', title: 'Save failed', message: 'Could not save page. Check that the slug is unique.' });
        return;
      }
      await loadPages();
      setShowEditModal(false);
      showToast({ type: 'success', message: activePage ? 'Page updated.' : 'Page created.' });
    } catch {
      showToast({ type: 'error', title: 'Save failed', message: 'Unable to save CMS page.' });
    } finally {
      setSaving(false);
    }
  };

  const publishedCount = pages.filter((p) => p.is_published).length;
  const draftCount = pages.length - publishedCount;
  const filtered = pages.filter(
    (p) =>
      (p.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.slug || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      <AdminSectionHeader
        eyebrow="Content management"
        title="CMS pages & static content"
        description="Author legal policies, about pages, and static site content."
        actions={
          <button
            type="button"
            onClick={() => handleOpenEdit()}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New CMS page</span>
          </button>
        }
      />

      {endpointUnavailable && (
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            The CMS pages endpoint (<span className="font-mono font-semibold">/admin/cms/website-pages/</span>) is not exposed in the current backend API. Static pages cannot be loaded or persisted until this route is mounted.
          </p>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total pages</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{pages.length}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Saved records</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Published</span>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{publishedCount}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Visible publicly</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Drafts</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">{draftCount}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Unpublished content</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Recorded views</span>
          <p className="text-2xl font-bold text-teal-700 mt-1">
            {pages.reduce((acc, p) => acc + (p.views || 0), 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Across saved pages</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <label htmlFor="admin-cms-search" className="sr-only">Search CMS pages</label>
          <input aria-label="Search pages by title or slug"
            id="admin-cms-search"
            type="search"
            placeholder="Search pages by title or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-9 pr-4 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" aria-hidden="true" />
        </div>
      </div>

      {/* Table & Mobile Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Mobile Cards */}
        <div className="space-y-3 p-3 lg:hidden">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-500">Loading CMS pages...</p>
          ) : loadError ? (
            <div className="py-8 text-center">
              <p className="text-sm font-semibold text-slate-700">Could not load CMS pages</p>
              <button
                type="button"
                onClick={loadPages}
                className="mt-3 inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Retry
              </button>
            </div>
          ) : endpointUnavailable ? (
            <div className="py-10 text-center text-slate-500">
              <Info className="w-7 h-7 mx-auto mb-2 text-amber-500" aria-hidden="true" />
              <p className="text-xs font-semibold text-slate-700">CMS pages endpoint not mounted in the current API.</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300" aria-hidden="true" />
              <p className="text-xs font-medium">No CMS pages found. Click &ldquo;New CMS page&rdquo; to create one.</p>
            </div>
          ) : (
            filtered.map((page) => (
              <article key={page.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Globe className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-900">{page.title}</h3>
                      <p className="truncate text-[11px] font-mono text-slate-400">/{page.slug}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(page.id)}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                      page.is_published
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    {page.is_published ? 'Published' : 'Draft'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>Updated {page.last_updated}</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {(page.views || 0).toLocaleString()} views
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(page)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                    aria-label={`Edit ${page.title}`}
                  >
                    <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingPage(page)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-rose-50 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                    aria-label={`Delete ${page.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-5 py-3.5">Page title & route</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Last updated</th>
                <th className="px-5 py-3.5">Views</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">Loading CMS pages...</td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center">
                    <p className="text-sm font-semibold text-slate-700">Could not load CMS pages</p>
                    <button
                      type="button"
                      onClick={loadPages}
                      className="mt-3 inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : endpointUnavailable ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    <Info className="w-7 h-7 mx-auto mb-2 text-amber-500" aria-hidden="true" />
                    <p className="text-xs font-semibold text-slate-700">CMS pages endpoint not mounted in the current API.</p>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300" aria-hidden="true" />
                    <p className="text-xs font-medium">No CMS pages found. Click &ldquo;New CMS page&rdquo; to create one.</p>
                  </td>
                </tr>
              ) : (
                filtered.map((page) => (
                  <tr key={page.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2.5">
                        <Globe className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                        <div>
                          <p className="font-semibold text-slate-900">{page.title}</p>
                          <p className="text-[11px] text-slate-400 font-mono">/{page.slug}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(page.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                          page.is_published
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        {page.is_published ? 'Published' : 'Draft'}
                      </button>
                    </td>

                    <td className="px-5 py-4 text-slate-500">{page.last_updated}</td>

                    <td className="px-5 py-4 font-mono font-semibold text-slate-800">
                      {(page.views || 0).toLocaleString()}
                    </td>

                    <td className="px-5 py-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(page)}
                        className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors inline-flex cursor-pointer"
                        title="Edit page"
                        aria-label={`Edit ${page.title}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingPage(page)}
                        className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors inline-flex cursor-pointer"
                        title="Delete page"
                        aria-label={`Delete ${page.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit/Add Modal */}
      <AdminModal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        closeDisabled={saving}
        title={activePage ? 'Edit CMS page' : 'Create CMS page'}
        description="Draft official platform documentation, terms, or static pages."
        titleId="cms-page-modal-title"
        footer={
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowEditModal(false)}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="cms-page-form"
              disabled={saving || !pageForm.title.trim()}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{saving ? 'Saving…' : activePage ? 'Save changes' : 'Create page'}</span>
            </button>
          </>
        }
      >
        <form id="cms-page-form" onSubmit={handleSavePage} className="space-y-4">
          <div>
            <label htmlFor="cms-title" className="text-xs font-semibold text-slate-700">Page title</label>
            <input
              id="cms-title"
              type="text"
              required
              value={pageForm.title}
              onChange={(e) => {
                const title = e.target.value;
                setPageForm({
                  ...pageForm,
                  title,
                  slug: pageForm.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
                });
              }}
              placeholder="e.g. Terms of Service"
              className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="cms-slug" className="text-xs font-semibold text-slate-700">Route slug</label>
            <input
              id="cms-slug"
              type="text"
              required
              value={pageForm.slug}
              onChange={(e) => setPageForm({ ...pageForm, slug: e.target.value })}
              placeholder="terms-of-service"
              className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono"
            />
          </div>

          <div>
            <label htmlFor="cms-content" className="text-xs font-semibold text-slate-700">Page content</label>
            <textarea
              id="cms-content"
              rows={6}
              value={pageForm.content}
              onChange={(e) => setPageForm({ ...pageForm, content: e.target.value })}
              placeholder="Write page copy or markdown..."
              className="w-full mt-1.5 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={pageForm.is_published}
              onChange={(e) => setPageForm({ ...pageForm, is_published: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700 focus:ring-teal-600"
            />
            <span>Publish immediately</span>
          </label>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deletingPage)}
        title="Delete CMS page?"
        description={`Are you sure you want to delete "${deletingPage?.title || ''}"? This action cannot be undone.`}
        confirmLabel="Delete page"
        loading={deleting}
        onCancel={() => setDeletingPage(null)}
        onConfirm={handleConfirmDelete}
        titleId="delete-cms-confirm-title"
      />
    </div>
  );
};
