import React, { useState, useEffect, useMemo } from 'react';
import { 
  FolderTree, 
  Plus, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  BookOpen, 
  Edit2, 
  Trash2,
  X,
  RefreshCw,
  Sparkles,
  Filter
} from 'lucide-react';
import { api } from '../../../services/api';
import { CourseCategory } from '../../../types';
import { AdminSectionHeader } from '../../../components/admin';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { useFocusTrap } from '../../../hooks/useFocusTrap';

const PRESET_ICONS = ['💻', '🎨', '📱', '🛡️', '📊', '🚀', '🤖', '🌐', '📚', '⚡', '🔬', '📁'];

export const AdminCategories: React.FC = () => {
  const [categories, setCategories] = useState<CourseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'hidden'>('all');
  
  // Modals & Forms
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CourseCategory | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<CourseCategory | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [addForm, setAddForm] = useState({
    name: '',
    slug: '',
    description: '',
    image: '📁',
    is_active: true
  });

  const [editForm, setEditForm] = useState({
    name: '',
    slug: '',
    description: '',
    image: '📁',
    is_active: true
  });

  const showNotification = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadCategories = async () => {
    try {
      setLoading(true);
      const data = await api.getCategories();
      setCategories(data);
    } catch (err) {
      console.error('Failed to load categories', err);
      showNotification('error', 'Unable to load categories from database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  useEscapeKey(Boolean(showAddModal || editingCategory || deletingCategory), () => {
    if (submitting) return;
    setShowAddModal(false);
    setEditingCategory(null);
    setDeletingCategory(null);
  });

  const addModalRef = useFocusTrap<HTMLDivElement>(showAddModal);
  const editModalRef = useFocusTrap<HTMLDivElement>(Boolean(editingCategory));
  const deleteModalRef = useFocusTrap<HTMLDivElement>(Boolean(deletingCategory));

  // Dynamic Metrics
  const totalCategories = categories.length;
  const activeCategories = useMemo(() => categories.filter(c => c.is_active).length, [categories]);
  const totalCourses = useMemo(() => categories.reduce((acc, c) => acc + (c.course_count || 0), 0), [categories]);
  const topCategory = useMemo(() => {
    if (categories.length === 0) return null;
    return [...categories].sort((a, b) => (b.course_count || 0) - (a.course_count || 0))[0];
  }, [categories]);
  const healthPercentage = useMemo(() => {
    if (totalCategories === 0) return 100;
    return Math.round((activeCategories / totalCategories) * 100);
  }, [totalCategories, activeCategories]);

  // Handle Toggle Active/Hidden
  const handleToggleActive = async (cat: CourseCategory) => {
    const updatedStatus = !cat.is_active;
    // Optimistic update
    setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, is_active: updatedStatus } : c));
    try {
      const res = await api.updateCategory(cat.id, { is_active: updatedStatus });
      if (res) {
        setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, ...res } : c));
        showNotification('success', `Category "${cat.name}" is now ${updatedStatus ? 'Active' : 'Hidden'}.`);
      } else {
        // Revert on null response
        setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, is_active: cat.is_active } : c));
        showNotification('error', 'Failed to update category status.');
      }
    } catch (err) {
      console.error('Error toggling category status', err);
      setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, is_active: cat.is_active } : c));
      showNotification('error', 'Failed to update category status.');
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (cat: CourseCategory) => {
    setEditingCategory(cat);
    setEditForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      image: cat.image || '📁',
      is_active: cat.is_active
    });
  };

  // Handle Add Category
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.name.trim()) return;

    setSubmitting(true);
    try {
      const payload: Partial<CourseCategory> = {
        name: addForm.name.trim(),
        slug: addForm.slug.trim() || addForm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        description: addForm.description.trim(),
        image: addForm.image.trim() || '📁',
        is_active: addForm.is_active
      };

      const created = await api.createCategory(payload);
      if (created) {
        setCategories(prev => [...prev, created]);
        setShowAddModal(false);
        setAddForm({ name: '', slug: '', description: '', image: '📁', is_active: true });
        showNotification('success', `Category "${created.name}" created successfully.`);
      } else {
        showNotification('error', 'Could not create category. Please check your slug uniqueness.');
      }
    } catch (err) {
      console.error('Error creating category', err);
      showNotification('error', 'Error creating category. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Category
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editForm.name.trim()) return;

    setSubmitting(true);
    try {
      const payload: Partial<CourseCategory> = {
        name: editForm.name.trim(),
        slug: editForm.slug.trim() || editForm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        description: editForm.description.trim(),
        image: editForm.image.trim() || '📁',
        is_active: editForm.is_active
      };

      const updated = await api.updateCategory(editingCategory.id, payload);
      if (updated) {
        setCategories(prev => prev.map(c => c.id === editingCategory.id ? { ...c, ...updated } : c));
        setEditingCategory(null);
        showNotification('success', `Category "${updated.name}" updated successfully.`);
      } else {
        showNotification('error', 'Could not update category. Please verify input values.');
      }
    } catch (err) {
      console.error('Error updating category', err);
      showNotification('error', 'Error updating category. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Delete Category
  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;

    setSubmitting(true);
    try {
      const success = await api.deleteCategory(deletingCategory.id);
      if (success) {
        setCategories(prev => prev.filter(c => c.id !== deletingCategory.id));
        showNotification('success', `Category "${deletingCategory.name}" removed successfully.`);
        setDeletingCategory(null);
      } else {
        showNotification('error', 'Failed to delete category. It may be restricted by existing dependencies.');
      }
    } catch (err) {
      console.error('Error deleting category', err);
      showNotification('error', 'Failed to delete category.');
    } finally {
      setSubmitting(false);
    }
  };

  // Filter Categories
  const filtered = useMemo(() => {
    return categories.filter(c => {
      const matchesSearch = 
        (c.name || '').toLowerCase().includes(search.toLowerCase()) || 
        (c.slug || '').toLowerCase().includes(search.toLowerCase()) ||
        (c.description || '').toLowerCase().includes(search.toLowerCase());
      
      const matchesStatus = 
        statusFilter === 'all' ? true :
        statusFilter === 'active' ? c.is_active :
        !c.is_active;

      return matchesSearch && matchesStatus;
    });
  }, [categories, search, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {feedback && (
        <div 
          className={`p-4 rounded-2xl border flex items-center justify-between shadow-lg transition-all lms-slide-in ${
            feedback.type === 'success' 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span className="text-xs font-semibold">{feedback.message}</span>
          </div>
          <button 
            onClick={() => setFeedback(null)} 
            className="p-1 hover:bg-black/5 rounded-lg text-slate-500 hover:text-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <AdminSectionHeader
        eyebrow="Catalog taxonomy"
        title="Course categories & tracks"
        description="Organize catalog disciplines and manage active curriculum tracks."
        actions={
          <>
            <button
              type="button"
              onClick={loadCategories}
              title="Refresh categories"
              aria-label="Refresh categories"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-teal-700' : ''}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New category</span>
            </button>
          </>
        }
      />

      {/* Dynamic KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Categories */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-sm transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Categories</span>
            <FolderTree className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1.5">{totalCategories}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {activeCategories} Active Tracks
          </span>
        </div>

        {/* Card 2: Catalog Courses */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-sm transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Catalog Courses</span>
            <BookOpen className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-black text-teal-700 mt-1.5">
            {totalCourses}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {totalCourses === 1 ? '1 course' : `${totalCourses} courses`} assigned
          </span>
        </div>

        {/* Card 3: Top In-Demand Field */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-sm transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Top In-Demand Field</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-base font-black text-slate-900 mt-2 truncate" title={topCategory?.name || 'No tracks'}>
            {topCategory ? topCategory.name : 'None yet'}
          </p>
          <span className="text-[11px] text-teal-700 font-semibold mt-1 block truncate">
            {topCategory && (topCategory.course_count || 0) > 0 
              ? `${topCategory.course_count} courses cataloged` 
              : 'Awaiting courses'}
          </span>
        </div>

        {/* Card 4: Taxonomy Health */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-sm transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Taxonomy Health</span>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
              healthPercentage >= 80 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}>
              {healthPercentage}%
            </span>
          </div>
          <p className={`text-2xl font-black mt-1.5 ${
            healthPercentage >= 80 ? 'text-emerald-600' : 'text-amber-600'
          }`}>
            {healthPercentage}%
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {activeCategories} of {totalCategories} tracks active
          </span>
        </div>
      </div>

      {/* Controls: Search & Status Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input aria-label="Search categories by name, slug, or details"
            type="text"
            placeholder="Search categories by name, slug, or details..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none transition-all"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          {search && (
            <button 
              onClick={() => setSearch('')}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 text-xs"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-auto bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'all' 
                ? 'bg-white text-teal-700 shadow-xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            All ({categories.length})
          </button>
          <button
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'active' 
                ? 'bg-white text-emerald-600 shadow-xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Active ({activeCategories})
          </button>
          <button
            onClick={() => setStatusFilter('hidden')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'hidden' 
                ? 'bg-white text-rose-600 shadow-xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Hidden ({totalCategories - activeCategories})
          </button>
        </div>
      </div>

      {/* Category Grid */}
      {loading ? (
        <div className="bg-white p-16 rounded-3xl border border-slate-200 text-center flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-teal-700" />
          <p className="text-xs font-semibold text-slate-500">Loading categories from database...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white p-16 rounded-3xl border border-slate-200 text-center flex flex-col items-center justify-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center text-xl text-slate-400 mb-2">
            📂
          </div>
          <p className="text-sm font-bold text-slate-700">No categories found</p>
          <p className="text-xs text-slate-400 max-w-sm">
            {search || statusFilter !== 'all' 
              ? 'No categories match your active search and filter criteria.' 
              : 'No categories exist yet. Click "New Category" to initialize your taxonomy tracks.'}
          </p>
          {(search || statusFilter !== 'all') && (
            <button
              onClick={() => { setSearch(''); setStatusFilter('all'); }}
              className="mt-3 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(cat => (
            <div
              key={cat.id}
              className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group"
            >
              <div>
                {/* Header: Icon + Status Badge + Actions */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span className="text-3xl p-3 bg-slate-50 rounded-2xl border border-slate-100 block shrink-0 select-none">
                    {cat.image || '📁'}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {/* Active/Hidden Toggle Badge */}
                    <button
                      onClick={() => handleToggleActive(cat)}
                      title={`Click to ${cat.is_active ? 'hide' : 'activate'}`}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                        cat.is_active 
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' 
                          : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      {cat.is_active ? 'Active' : 'Hidden'}
                    </button>

                    {/* Edit Action Button */}
                    <button
                      onClick={() => handleOpenEdit(cat)}
                      title="Edit Category"
                      className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete Action Button */}
                    <button
                      onClick={() => setDeletingCategory(cat)}
                      title="Delete Category"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Details */}
                <h3 className="font-bold text-slate-900 text-base leading-snug">{cat.name}</h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">/{cat.slug}</p>
                <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                  {cat.description || 'No description provided.'}
                </p>
              </div>

              {/* Footer */}
              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs font-bold text-teal-700 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  <span>{cat.course_count || 0} {cat.course_count === 1 ? 'Course' : 'Courses'}</span>
                </span>

                <button
                  onClick={() => handleToggleActive(cat)}
                  className="text-xs text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
                >
                  {cat.is_active ? 'Disable' : 'Enable'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Category Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setShowAddModal(false);
            }
          }}
        >
          <div
            ref={addModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Add learning category"
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 lms-scale-in"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Add Learning Category</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Create a new category track for organizing catalog courses.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                aria-label="Close modal"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Category Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Artificial Intelligence & ML"
                  value={addForm.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setAddForm(prev => ({ 
                      ...prev, 
                      name, 
                      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') 
                    }));
                  }}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">URL Slug</label>
                  <input
                    type="text"
                    required
                    value={addForm.slug}
                    onChange={(e) => setAddForm(prev => ({ ...prev, slug: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Icon / Emoji</label>
                  <input
                    type="text"
                    placeholder="📁"
                    value={addForm.image}
                    onChange={(e) => setAddForm(prev => ({ ...prev, image: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 text-center text-lg transition-colors"
                  />
                </div>
              </div>

              {/* Preset Icons */}
              <div>
                <label className="text-[10px] font-medium text-slate-400 block mb-1">Quick Icons</label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_ICONS.map(icon => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setAddForm(prev => ({ ...prev, image: icon }))}
                      className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center border transition-all cursor-pointer ${
                        addForm.image === icon 
                          ? 'border-teal-600 bg-teal-50 shadow-xs' 
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Description</label>
                <textarea
                  rows={3}
                  placeholder="Overview of this domain curriculum..."
                  value={addForm.description}
                  onChange={(e) => setAddForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 transition-colors"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="add-active"
                  checked={addForm.is_active}
                  onChange={(e) => setAddForm(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="rounded text-teal-700 focus:ring-teal-600 h-4 w-4"
                />
                <label htmlFor="add-active" className="text-xs font-semibold text-slate-700 select-none cursor-pointer">
                  Activate track immediately for course assignment
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !addForm.name.trim()}
                  className="px-5 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-md shadow-teal-200 cursor-pointer disabled:opacity-50 transition-all"
                >
                  {submitting ? 'Creating...' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Category Modal */}
      {editingCategory && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setEditingCategory(null);
            }
          }}
        >
          <div
            ref={editModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Edit category"
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 lms-scale-in"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Edit Category</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update taxonomy parameters for "{editingCategory.name}".
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                aria-label="Close modal"
                onClick={() => setEditingCategory(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Category Title</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">URL Slug</label>
                  <input
                    type="text"
                    required
                    value={editForm.slug}
                    onChange={(e) => setEditForm(prev => ({ ...prev, slug: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Icon / Emoji</label>
                  <input
                    type="text"
                    placeholder="📁"
                    value={editForm.image}
                    onChange={(e) => setEditForm(prev => ({ ...prev, image: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 text-center text-lg transition-colors"
                  />
                </div>
              </div>

              {/* Preset Icons */}
              <div>
                <label className="text-[10px] font-medium text-slate-400 block mb-1">Quick Icons</label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_ICONS.map(icon => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setEditForm(prev => ({ ...prev, image: icon }))}
                      className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center border transition-all cursor-pointer ${
                        editForm.image === icon 
                          ? 'border-teal-600 bg-teal-50 shadow-xs' 
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Description</label>
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 transition-colors"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="edit-active"
                  checked={editForm.is_active}
                  onChange={(e) => setEditForm(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="rounded text-teal-700 focus:ring-teal-600 h-4 w-4"
                />
                <label htmlFor="edit-active" className="text-xs font-semibold text-slate-700 select-none cursor-pointer">
                  Active (visible in public catalog and filters)
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setEditingCategory(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !editForm.name.trim()}
                  className="px-5 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-md shadow-teal-200 cursor-pointer disabled:opacity-50 transition-all"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingCategory && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setDeletingCategory(null);
            }
          }}
        >
          <div
            ref={deleteModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Delete category"
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 lms-scale-in"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete Category</h3>
                <p className="text-xs text-slate-500">Confirm taxonomy removal</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete category <span className="font-bold text-slate-900">"{deletingCategory.name}"</span>?
            </p>

            {(deletingCategory.course_count || 0) > 0 && (
              <div className="mt-3 p-3 bg-amber-50 rounded-2xl border border-amber-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800 leading-snug">
                  <span className="font-bold">Notice:</span> This category is linked to{' '}
                  <span className="font-bold">{deletingCategory.course_count}</span> course(s). 
                  Courses will remain in the database but will become uncategorized.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-5 mt-4 border-t border-slate-100">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setDeletingCategory(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md shadow-rose-200 cursor-pointer disabled:opacity-50 transition-all"
              >
                {submitting ? 'Deleting...' : 'Delete Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
