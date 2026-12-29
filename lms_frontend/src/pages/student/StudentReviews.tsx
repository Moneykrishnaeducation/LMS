import React, { useCallback, useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { Course, Review } from '../../types';

export const StudentReviews: React.FC = () => {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [course, setCourse] = useState('');
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [all, dashboard] = await Promise.all([
        api.getReviews(undefined, { throwOnError: true }),
        api.getStudentDashboard({ throwOnError: true })
      ]);
      setReviews(all.filter(r => r.student_id === user?.id));
      setCourses(dashboard.enrollments.map(e => e.course).filter(Boolean));
      setError('');
    } catch { setError('Could not load your reviews or enrolled courses. Please retry.'); }
    finally { setLoading(false); }
  }, [user?.id]);
  useEffect(() => { void load(); }, [load]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course || !comment.trim() || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api.createReview({ course: Number(course), rating: Number(rating), review_text: comment.trim() });
      if (!result) throw new Error();
      setComment(''); setCourse(''); setNotice('Your review was submitted.'); await load();
    } catch { setError('Your review could not be submitted. Please try again.'); }
    finally { setBusy(false); }
  };
  return <div className="mx-auto max-w-5xl space-y-5 pb-10">
    <header className="border-b border-slate-200 pb-5"><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Learning feedback</p>
      <h1 className="mt-1 text-3xl font-bold text-slate-900">My course reviews</h1>
      <p className="mt-1 text-sm text-slate-600">Share feedback on enrolled courses and read your reviews.</p></header>
    {error && <div role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-800">{error} <button onClick={() => void load()} className="underline">Retry loading</button></div>}
    {notice && <p role="status" className="rounded-xl bg-teal-50 p-3 text-teal-800">{notice}</p>}
    {loading ? <p role="status">Loading reviews…</p> : <>
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-xl font-bold">Write a review</h2>
        <label className="block text-sm font-semibold">Course<select required value={course} onChange={e => setCourse(e.target.value)} className="mt-1 w-full rounded-lg border p-2">
          <option value="">Select a course</option>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
        <label className="block text-sm font-semibold">Rating<select value={rating} onChange={e => setRating(e.target.value)} className="mt-1 w-full rounded-lg border p-2">
          {[5,4,3,2,1].map(n => <option key={n} value={n}>{n} / 5</option>)}</select></label>
        <label className="block text-sm font-semibold">Feedback<textarea required rows={4} value={comment} onChange={e => setComment(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label>
        <button disabled={busy || !courses.length} className="rounded-xl bg-teal-700 px-4 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? 'Submitting…' : 'Submit review'}</button>
        {!courses.length && <p className="text-sm text-slate-500">Enroll in a course to write a review.</p>}
      </form>
      <section className="space-y-3"><h2 className="text-xl font-bold">Your reviews</h2>
        {!reviews.length && <p className="rounded-xl bg-white p-5 text-slate-600">No reviews yet.</p>}
        {reviews.map(r => <article key={r.id} className="space-y-2 rounded-2xl border bg-white p-5">
          <h3 className="font-bold">{r.course_title}</h3><p className="flex items-center gap-1 text-amber-700"><Star size={16}/> {r.rating} / 5</p>
          <p className="whitespace-pre-wrap text-sm">{r.comment}</p>
          {r.response && <p className="rounded-lg bg-teal-50 p-3 text-sm">Staff response · {r.response}</p>}
        </article>)}
      </section>
    </>}
  </div>;
};
