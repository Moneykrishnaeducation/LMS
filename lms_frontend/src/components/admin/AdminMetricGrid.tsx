import React from 'react';
import type { LucideIcon } from 'lucide-react';

type Tone = 'teal' | 'amber' | 'blue' | 'violet' | 'rose';
export interface AdminMetric {
  label: string;
  value: React.ReactNode;
  detail: string;
  icon: LucideIcon;
  tone?: Tone;
  selected?: boolean;
  onSelect?: () => void;
}

const tones: Record<Tone, string> = {
  teal: 'bg-teal-50 text-teal-700', amber: 'bg-amber-50 text-amber-700',
  blue: 'bg-blue-50 text-blue-700', violet: 'bg-violet-50 text-violet-700', rose: 'bg-rose-50 text-rose-700',
};

export const AdminMetricGrid: React.FC<{ metrics: AdminMetric[]; label: string }> = ({ metrics, label }) => (
  <section aria-label={label} className={`grid grid-cols-2 gap-3 lg:gap-4 ${metrics.length === 5 ? 'xl:grid-cols-5' : 'lg:grid-cols-4'}`}>
    {metrics.map(({ label: name, value, detail, icon: Icon, tone = 'teal', selected, onSelect }, index) => {
      const content = <>
        <span className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold leading-5 text-slate-600 sm:text-sm">{name}</span>
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}><Icon aria-hidden="true" className="h-4 w-4" /></span>
        </span>
        <span className="mt-2 block text-2xl font-bold tracking-tight text-slate-950 tabular-nums sm:text-3xl">{value}</span>
        <span className="mt-1 block text-xs leading-5 text-slate-500">{detail}</span>
      </>;
      const base = `min-w-0 rounded-2xl border bg-white p-3.5 text-left shadow-sm sm:p-4 ${metrics.length % 2 === 1 && index === metrics.length - 1 ? 'col-span-2 xl:col-span-1' : ''}`;
      return onSelect ? <button key={name} type="button" aria-pressed={Boolean(selected)} onClick={onSelect}
        className={`${base} transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${selected ? 'border-teal-600 ring-1 ring-teal-600' : 'border-slate-200 hover:border-teal-300'}`}>{content}</button>
        : <div key={name} className={`${base} border-slate-200`}>{content}</div>;
    })}
  </section>
);
