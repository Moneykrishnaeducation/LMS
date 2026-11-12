import React, { useState, useEffect } from 'react';
import { 
  FolderTree, 
  Plus, 
  Search, 
  CheckCircle, 
  XCircle, 
  BookOpen, 
  Edit2, 
  Trash2,
  Layers
} from 'lucide-react';
import { api } from '../../services/api';
import { CourseCategory } from '../../types';

export const AdminCategories: React.FC = () => {
  const [categories, setCategories] = useState<CourseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCat, setNewCat] = useState({
    name: '',
    slug: '',
    description: '',
    image: '📁'
  });

  const loadCategories = () => {
    api.getCategories()
      .then(setCategories)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleToggleActive = async (id: number) => {
    const target = categories.find(c => c.id === id);
    if (!target) return;
    const newStatus = !target.is_active;
    setCategories(prev => prev.map(c => c.id === id ? { ...c, is_active: newStatus } : c));
    await api.updateCategory(id, { is_active: newStatus });
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCat.name) return;

    const payload: Partial<CourseCategory> = {
      name: newCat.name,
      slug: newCat.slug || newCat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      description: newCat.description || 'Enterprise learning track.',
      image: newCat.image || '📚',
      is_active: true
    };

    const created = await api.createCategory(payload);
    if (created) {
      setCategories(prev => [...prev, created]);
    } else {
      loadCategories();
    }
    setShowAddModal(false);
    setNewCat({ name: '', slug: '', description: '', image: '📁' });
  };

  const filtered = categories.filter(c => 
    (c.name || '').toLowerCase().includes(search.toLowerCase()) || 
    (c.slug || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <FolderTree className="w-3.5 h-3.5" />
            <span>Taxonomy & Structuring</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Course Categories & Tracks
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Organize catalog disciplines, manage taxonomy tags, and highlight specialized career learning paths.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Category</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Categories</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{categories.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {categories.filter(c => c.is_active).length} Active Tracks
          </span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Catalog Courses</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {categories.reduce((acc, c) => acc + (c.course_count || 0), 0)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Assigned across tracks</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Top In-Demand Field</span>
          <p className="text-lg font-black text-slate-900 mt-1 truncate">Software Engineering</p>
          <span className="text-[11px] text-indigo-600 font-semibold mt-1 block">Active curriculum</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Taxonomy Health</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">100%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Zero orphan courses</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search categories by name or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Category Grid */}
      {loading ? (
        <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-400 text-xs">
          Loading categories from database...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-400 text-xs">
          No categories found. Click "New Category" to create one.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(cat => (
            <div
              key={cat.id}
              className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span className="text-3xl p-3 bg-slate-50 rounded-2xl border border-slate-100 block">
                    {cat.image || '📁'}
                  </span>
                  <button
                    onClick={() => handleToggleActive(cat.id)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                      cat.is_active 
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {cat.is_active ? 'Active' : 'Hidden'}
                  </button>
                </div>

                <h3 className="font-bold text-slate-900 text-base">{cat.name}</h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">/{cat.slug}</p>
                <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                  {cat.description || 'Comprehensive learning modules and professional development syllabus.'}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-600 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  <span>{cat.course_count || 0} Courses</span>
                </span>

                <button
                  onClick={() => handleToggleActive(cat.id)}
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Add Learning Category</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Create a new category for grouping course offerings.
            </p>

            <form onSubmit={handleAddCategory} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Category Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mobile Development (Flutter & iOS)"
                  value={newCat.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setNewCat({ 
                      ...newCat, 
                      name, 
                      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') 
                    });
                  }}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">URL Slug</label>
                  <input
                    type="text"
                    required
                    value={newCat.slug}
                    onChange={(e) => setNewCat({ ...newCat, slug: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Icon / Emoji</label>
                  <input
                    type="text"
                    placeholder="📱"
                    value={newCat.image}
                    onChange={(e) => setNewCat({ ...newCat, image: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 text-center text-lg"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Description</label>
                <textarea
                  rows={3}
                  placeholder="Overview of this domain..."
                  value={newCat.description}
                  onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 cursor-pointer"
                >
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
