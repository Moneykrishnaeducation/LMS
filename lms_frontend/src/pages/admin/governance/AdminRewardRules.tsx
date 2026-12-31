import React, { useCallback, useEffect, useState } from 'react';
import { Check, Loader2, RefreshCw, Save, Star } from 'lucide-react';
import { apiClient } from '../../../services/api';

interface RewardRule {
  id: number;
  code: string;
  name: string;
  description: string;
  points: number;
  is_active: boolean;
}

export const AdminRewardRules: React.FC = () => {
  const [rules, setRules] = useState<RewardRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      const response = await apiClient.get('/api/admin/reward-rules/');
      const data = response.data;
      setRules(Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : []);
    } catch {
      setMessage('Unable to load reward rules. Apply the backend migration and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const updateLocal = (id: number, patch: Partial<RewardRule>) => {
    setRules(current => current.map(rule => rule.id === id ? { ...rule, ...patch } : rule));
  };

  const save = async (rule: RewardRule) => {
    setSaving(rule.id);
    setMessage('');
    try {
      const response = await apiClient.patch(`/api/admin/reward-rules/${rule.id}/`, {
        points: Math.max(0, Math.floor(Number(rule.points) || 0)),
        is_active: rule.is_active,
      });
      updateLocal(rule.id, response.data);
      setMessage(`Saved: ${rule.name}`);
    } catch {
      setMessage(`Could not save ${rule.name}. Please try again.`);
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Automatic star rewards</h2>
          <p className="mt-1 text-sm text-slate-500">Control how many stars students earn for learning activities.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {message && <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</p>}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading reward rules…</div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="divide-y divide-slate-100">
            {rules.map(rule => (
              <div key={rule.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Star className="h-4 w-4 shrink-0 text-amber-500" />
                    <h3 className="font-semibold text-slate-900">{rule.name}</h3>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{rule.description}</p>
                  <p className="mt-1 text-xs text-slate-400">Rule: {rule.code}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input type="checkbox" checked={rule.is_active} onChange={event => updateLocal(rule.id, { is_active: event.target.checked })} className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600" />
                    Active
                  </label>
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    Stars
                    <input type="number" min="0" step="1" value={rule.points} onChange={event => updateLocal(rule.id, { points: Math.max(0, Number(event.target.value) || 0) })} className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100" />
                  </label>
                  <button type="button" onClick={() => void save(rule)} disabled={saving === rule.id} className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60">
                    {saving === rule.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Save
                  </button>
                </div>
              </div>
            ))}
            {rules.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No reward rules are configured.</p>}
          </div>
        </div>
      )}
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Changes apply to future activities. Previously awarded stars are not recalculated or removed.
      </div>
    </section>
  );
};
