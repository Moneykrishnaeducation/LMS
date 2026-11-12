import React, { useState } from 'react';
import { 
  FileText, 
  Search, 
  Plus, 
  Edit2, 
  Eye, 
  Trash2, 
  CheckCircle, 
  Clock, 
  Globe, 
  ExternalLink
} from 'lucide-react';
import { mockCMSPages } from '../../services/mockData';
import { CMSPage } from '../../types';

export const AdminCMS: React.FC = () => {
  const [pages, setPages] = useState<CMSPage[]>(mockCMSPages);
  const [search, setSearch] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [activePage, setActivePage] = useState<CMSPage | null>(null);
  const [pageForm, setPageForm] = useState({
    title: '',
    slug: '',
    is_published: true,
    content: ''
  });

  const handleTogglePublish = (id: number) => {
    setPages(prev => prev.map(p => p.id === id ? { ...p, is_published: !p.is_published } : p));
  };

  const handleOpenEdit = (page?: CMSPage) => {
    if (page) {
      setActivePage(page);
      setPageForm({
        title: page.title,
        slug: page.slug,
        is_published: page.is_published,
        content: '# ' + page.title + '\n\nWelcome to the official policy and information page of Zenler Enterprise Academy.'
      });
    } else {
      setActivePage(null);
      setPageForm({
        title: '',
        slug: '',
        is_published: true,
        content: ''
      });
    }
    setShowEditModal(true);
  };

  const handleSavePage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pageForm.title) return;

    if (activePage) {
      setPages(prev => prev.map(p => p.id === activePage.id ? {
        ...p,
        title: pageForm.title,
        slug: pageForm.slug,
        is_published: pageForm.is_published,
        last_updated: new Date().toISOString().split('T')[0]
      } : p));
    } else {
      const created: CMSPage = {
        id: Date.now(),
        title: pageForm.title,
        slug: pageForm.slug || pageForm.title.toLowerCase().replace(/\s+/g, '-'),
        is_published: pageForm.is_published,
        last_updated: new Date().toISOString().split('T')[0],
        views: 0
      };
      setPages([...pages, created]);
    }
    setShowEditModal(false);
  };

  const filtered = pages.filter(p => 
    p.title.toLowerCase().includes(search.toLowerCase()) || 
    p.slug.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <FileText className="w-3.5 h-3.5" />
            <span>Content Management & SEO</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            CMS Pages & Static Content
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Author legal disclaimers, institution honor pledges, about us narratives, and marketing landing pages.
          </p>
        </div>

        <button
          onClick={() => handleOpenEdit()}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New CMS Page</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total CMS Pages</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{pages.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {pages.filter(p => p.is_published).length} Published
          </span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Page Views</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {pages.reduce((acc, p) => acc + p.views, 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Organic & platform reads</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">SEO Indexing</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">100%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Canonical tags verified</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Average Read Duration</span>
          <p className="text-2xl font-black text-purple-600 mt-1">3.2 Mins</p>
          <span className="text-[11px] text-slate-400 mt-1 block">High compliance read</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search pages by title or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Pages Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Page Title</th>
                <th className="px-6 py-3.5">Route Slug</th>
                <th className="px-6 py-3.5">Lifetime Readers</th>
                <th className="px-6 py-3.5">Last Revision</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filtered.map((page) => (
                <tr key={page.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900">
                    {page.title}
                  </td>

                  <td className="px-6 py-4 font-mono text-indigo-600">
                    /{page.slug}
                  </td>

                  <td className="px-6 py-4 font-bold text-slate-700">
                    {page.views.toLocaleString()} views
                  </td>

                  <td className="px-6 py-4 text-slate-500">
                    {page.last_updated}
                  </td>

                  <td className="px-6 py-4">
                    {page.is_published ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                        <CheckCircle className="w-3.5 h-3.5" />
                        Published
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400 font-bold">
                        <Clock className="w-3.5 h-3.5" />
                        Draft
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4 text-right space-x-2">
                    <button
                      onClick={() => handleOpenEdit(page)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleTogglePublish(page.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <span>{page.is_published ? 'Unpublish' : 'Publish'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editor Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">
              {activePage ? 'Edit CMS Article' : 'Author New Static Page'}
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Specify page metadata and Markdown content.
            </p>

            <form onSubmit={handleSavePage} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Page Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Terms of Service & Refund Policy"
                  value={pageForm.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    setPageForm({
                      ...pageForm,
                      title,
                      slug: activePage ? pageForm.slug : title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
                    });
                  }}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">URL Slug</label>
                <input
                  type="text"
                  required
                  value={pageForm.slug}
                  onChange={(e) => setPageForm({ ...pageForm, slug: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Content (Markdown)</label>
                <textarea
                  rows={6}
                  value={pageForm.content}
                  onChange={(e) => setPageForm({ ...pageForm, content: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-mono"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="pub-check"
                  checked={pageForm.is_published}
                  onChange={(e) => setPageForm({ ...pageForm, is_published: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <label htmlFor="pub-check" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Publish immediately to public navigation
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 cursor-pointer"
                >
                  Save Page
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
