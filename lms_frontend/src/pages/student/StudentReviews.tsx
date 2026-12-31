import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen, CheckCircle2, MessageSquareText, RefreshCw, Search,
  Send, Sparkles, Star, ThumbsUp
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { Course, Review } from '../../types';

export const StudentReviews: React.FC = () => {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [course, setCourse] = useState('');
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [all, dashboard] = await Promise.all([
        api.getReviews(undefined, { throwOnError: true }),
        api.getStudentDashboard({ throwOnError: true })
      ]);
      setReviews(all.filter(r => r.student_id === user?.id));
      setCourses(dashboard.enrollments.map(e => e.course).filter(Boolean));
    } catch {
      setError('We could not load your reviews or enrolled courses. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { void load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course || !title.trim() || !comment.trim() || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api.createReview({
        course: Number(course),
        rating,
        review_title: title.trim(),
        review_text: comment.trim()
      });
      if (!result) throw new Error('Review submission failed');
      setTitle('');
      setComment('');
      setCourse('');
      setRating(5);
      setNotice('Your review has been submitted successfully.');
      await load();
    } catch {
      setError('Your review could not be submitted. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const filteredReviews = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return reviews;
    return reviews.filter(review =>
      (review.course_title || '').toLowerCase().includes(term) ||
      (review.review_title || '').toLowerCase().includes(term) ||
      (review.comment || '').toLowerCase().includes(term) ||
      (review.response || '').toLowerCase().includes(term)
    );
  }, [reviews, search]);

  const averageRating = reviews.length
    ? reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length
    : 0;
  const respondedCount = reviews.filter(review => Boolean(review.response?.trim())).length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-10">
      <header className="flex flex-col gap-4 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-teal-700">
            <Sparkles size={14} /> Learning feedback
          </p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">My course reviews</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Share what you have learned, help other students choose their next course, and keep track of staff responses.
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading}
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-teal-200 hover:text-teal-800 disabled:cursor-wait disabled:opacity-60 sm:self-auto">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </header>

      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="shrink-0 font-bold underline underline-offset-2">Try again</button>
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 size={17} /> {notice}
        </div>
      )}

      <section aria-label="Review overview" className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Reviews submitted</p>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-50 text-teal-700"><MessageSquareText size={18} /></span>
          </div>
          <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{loading ? '—' : reviews.length}</p>
          <p className="mt-1 text-xs text-slate-500">Your course feedback</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Average rating</p>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><Star size={18} /></span>
          </div>
          <p className="mt-3 flex items-baseline gap-2 text-3xl font-extrabold tracking-tight text-slate-900">
            {loading || !reviews.length ? '—' : averageRating.toFixed(1)}
            {!loading && reviews.length > 0 && <span className="text-sm font-medium text-slate-400">/ 5</span>}
          </p>
          <p className="mt-1 text-xs text-slate-500">Based on your ratings</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Staff responses</p>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-700"><ThumbsUp size={18} /></span>
          </div>
          <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{loading ? '—' : respondedCount}</p>
          <p className="mt-1 text-xs text-slate-500">Reviews with a reply</p>
        </div>
      </section>

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.35fr)]">
        <form onSubmit={submit} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-gradient-to-r from-teal-50/80 to-white px-5 py-5 sm:px-6">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700"><Star size={14} /> Your experience matters</p>
            <h2 className="mt-2 text-xl font-bold text-slate-900">Write a review</h2>
            <p className="mt-1 text-sm text-slate-600">A thoughtful review helps improve the learning experience.</p>
          </div>
          <div className="space-y-5 p-5 sm:p-6">
            <div>
              <label htmlFor="review-course" className="mb-2 block text-sm font-semibold text-slate-800">Choose a course</label>
              <div className="relative">
                <BookOpen size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select id="review-course" required value={course} onChange={e => setCourse(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10">
                  <option value="">Select an enrolled course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-slate-800">Your rating</legend>
              <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map(value => (
                  <button key={value} type="button" role="radio" aria-checked={rating === value}
                    aria-label={`${value} out of 5 stars`} onClick={() => setRating(value)}
                    className={`grid h-10 w-10 place-items-center rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${value <= rating ? 'text-amber-500 hover:bg-amber-50' : 'text-slate-300 hover:bg-slate-50'}`}>
                    <Star size={24} fill={value <= rating ? 'currentColor' : 'none'} strokeWidth={1.8} />
                  </button>
                ))}
                <span className="ml-2 text-sm font-semibold text-slate-600">{rating} / 5</span>
              </div>
            </fieldset>
            <div>
              <label htmlFor="review-title" className="mb-2 block text-sm font-semibold text-slate-800">Review title</label>
              <input id="review-title" type="text" required maxLength={220} value={title} onChange={e => setTitle(e.target.value)}
                placeholder="Summarize your experience in a short headline"
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label htmlFor="review-feedback" className="text-sm font-semibold text-slate-800">Your feedback</label>
                <span className="text-xs text-slate-400">{comment.length} characters</span>
              </div>
              <textarea id="review-feedback" required rows={5} value={comment} onChange={e => setComment(e.target.value)}
                placeholder="What did you enjoy? What could be improved?"
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" />
              <p className="mt-2 text-xs text-slate-500">Keep your feedback constructive and specific.</p>
            </div>
            <button type="submit" disabled={busy || loading || !courses.length || !course || !title.trim() || !comment.trim()}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-700/20 disabled:cursor-not-allowed disabled:opacity-50">
              <Send size={16} /> {busy ? 'Submitting review…' : 'Submit review'}
            </button>
            {!loading && !courses.length && <p className="text-center text-xs text-slate-500">You need an enrolled course before you can submit a review.</p>}
          </div>
        </form>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="your-reviews-heading">
          <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="your-reviews-heading" className="text-xl font-bold text-slate-900">Your reviews</h2>
              <p className="mt-1 text-sm text-slate-500">Feedback you have shared with the learning team.</p>
            </div>
            <label className="relative block w-full md:max-w-56">
              <span className="sr-only">Search your reviews</span>
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search reviews…"
                className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10" />
            </label>
          </div>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <div role="status" aria-label="Loading reviews" className="space-y-4 p-5 sm:p-6">
                {[1, 2].map(item => <div key={item} className="animate-pulse space-y-3">
                  <div className="h-4 w-2/5 rounded bg-slate-100" />
                  <div className="h-3 w-1/4 rounded bg-slate-100" />
                  <div className="h-16 rounded-xl bg-slate-100" />
                </div>)}
              </div>
            ) : filteredReviews.length ? filteredReviews.map(review => (
              <article key={review.id} className="p-5 transition hover:bg-slate-50/60 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words text-base font-bold text-slate-900">{review.course_title || 'Course review'}</h3>
                    <div className="mt-2 flex items-center gap-1.5" aria-label={`Rated ${review.rating} out of 5`}>
                      {[1, 2, 3, 4, 5].map(value => <Star key={value} size={14}
                        className={value <= Number(review.rating) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} />)}
                      <span className="ml-1 text-xs font-semibold text-slate-600">{review.rating}/5</span>
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    review.response?.trim() || review.is_approved
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}>
                    {review.response?.trim() ? (
                      <><CheckCircle2 size={13} /> Responded</>
                    ) : review.is_approved ? (
                      <><CheckCircle2 size={13} /> Live</>
                    ) : (
                      'Pending approval'
                    )}
                  </span>
                </div>
                {review.review_title?.trim() && (
                  <p className="mt-3 text-sm font-bold text-slate-900">{review.review_title}</p>
                )}
                <p className={`${review.review_title?.trim() ? 'mt-1.5' : 'mt-4'} whitespace-pre-wrap break-words text-sm leading-6 text-slate-700`}>{review.comment}</p>
                {review.response?.trim() && (
                  <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50/70 p-4">
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-800"><MessageSquareText size={14} /> Staff response</p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{review.response}</p>
                  </div>
                )}
              </article>
            )) : (
              <div className="px-6 py-12 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-teal-50 text-teal-700"><MessageSquareText size={22} /></span>
                <h3 className="mt-4 text-sm font-bold text-slate-900">{search ? 'No matching reviews' : 'Your reviews will appear here'}</h3>
                <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">
                  {search ? 'Try a different course name or keyword.' : 'After you submit feedback on a course, you can track your rating and any staff response here.'}
                </p>
              </div>
            )}
          </div>
        </section>
      </section>
    </div>
  );
};
