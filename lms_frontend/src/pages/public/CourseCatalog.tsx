import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, BookOpen, X, AlertCircle, RotateCw } from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseCategory } from '../../types';
import { CourseCard } from '../../components/course/CourseCard';

export const CourseCatalog: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<CourseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedCategory = searchParams.get('category') || '';
  const selectedLevel = searchParams.get('level') || 'all';
  const searchQuery = searchParams.get('search') || '';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [coursesPage, catList] = await Promise.all([
        api.getCoursesPaginated({
          page: 1,
          page_size: 200,
          category: selectedCategory || undefined,
          search: searchQuery || undefined,
          approval_status: 'approved',
        }),
        api.getCategories({ is_active: true }),
      ]);
      const approvedCourses = (coursesPage?.results || []).filter((c) => {
        if (!c || c.approval_status !== 'approved') return false;
        if (c.category && c.category.is_active === false) return false;
        if (selectedLevel !== 'all' && c.course_level !== selectedLevel) return false;
        return true;
      });
      const activeCategories = (catList || []).filter((c) => c && c.is_active);
      setCourses(approvedCourses);
      setCategories(activeCategories);
    } catch {
      setError('Unable to load the course catalog right now. Please try again.');
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedLevel, searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Curated Curriculum</span>
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Explore All Courses
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Discover production-level tutorials, real-world case studies, and certification paths.
          </p>
        </div>

        {/* Search input in catalog */}
        <div className="w-full md:w-80 relative">
          <label htmlFor="catalog-search" className="sr-only">
            Search courses
          </label>
          <input
            id="catalog-search"
            type="search"
            placeholder="Search titles or keywords..."
            value={searchQuery}
            onChange={(e) => updateParam('search', e.target.value)}
            className="w-full pl-9 pr-9 py-2 text-xs bg-white border border-slate-200 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" aria-hidden="true" />
          {searchQuery && (
            <button
              type="button"
              onClick={() => updateParam('search', '')}
              aria-label="Clear search"
              className="absolute right-2 top-2 p-0.5 rounded-md text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        {/* Category Pills */}
        <div
          role="group"
          aria-label="Filter courses by category"
          className="flex items-center gap-2 overflow-x-auto pb-1 min-w-0 max-w-full"
        >
          <button
            type="button"
            aria-pressed={!selectedCategory}
            onClick={() => updateParam('category', '')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              !selectedCategory
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Categories
          </button>
          {categories.filter(cat => cat.is_active).map((cat) => (
            <button
              type="button"
              key={cat.id}
              aria-pressed={selectedCategory === cat.slug}
              onClick={() => updateParam('category', cat.slug)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat.slug
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Level Selector */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="catalog-level-filter" className="text-xs text-slate-500 font-medium">
            Level:
          </label>
          <select
            id="catalog-level-filter"
            value={selectedLevel}
            onChange={(e) => updateParam('level', e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="all">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>

          {(selectedCategory || selectedLevel !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs text-rose-600 hover:underline font-semibold ml-1 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="lms-slide-in flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-xs text-rose-800 shadow-2xs"
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span className="font-semibold">{error}</span>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors cursor-pointer shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Results grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 bg-slate-200 rounded-2xl animate-pulse"></div>
          ))}
        </div>
      ) : error ? null : courses.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 mx-auto flex items-center justify-center mb-3">
            <BookOpen className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-800">No courses match your criteria</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Try adjusting your search query, selecting another category, or clearing the level filter.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-4 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div>
          <div className="text-xs text-slate-500 font-medium mb-4">
            Showing <span className="font-bold text-slate-800">{courses.length}</span> published course{courses.length !== 1 ? 's' : ''}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
