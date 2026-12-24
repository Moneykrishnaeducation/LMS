import React from 'react';
import { useSearchParams } from 'react-router-dom';

export interface WorkspaceTab {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  hidden?: boolean;
  render: () => React.ReactNode;
}

interface TabbedWorkspaceProps {
  title: string;
  subtitle?: string;
  tabs: WorkspaceTab[];
  defaultTab?: string;
}

export const TabbedWorkspace: React.FC<TabbedWorkspaceProps> = ({
  title,
  subtitle,
  tabs,
  defaultTab,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const visibleTabs = tabs.filter((t) => !t.hidden);
  const requestedTab = searchParams.get('tab');
  const activeTab =
    visibleTabs.find((t) => t.id === requestedTab) ||
    visibleTabs.find((t) => t.id === defaultTab) ||
    visibleTabs[0];

  if (!activeTab) return null;

  const handleSelect = (tabId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">{title}</h1>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <div
            role="tablist"
            aria-label={title}
            className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100/90 p-1"
          >
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelect(tab.id)}
                  className={[
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600',
                    isActive
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white/80 hover:text-slate-900',
                  ].join(' ')}
                >
                  {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div role="tabpanel">{activeTab.render()}</div>
    </div>
  );
};
