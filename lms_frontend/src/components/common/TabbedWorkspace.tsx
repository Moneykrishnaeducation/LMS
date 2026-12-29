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
  const visibleTabs = tabs.filter((tab) => !tab.hidden);
  const requestedTab = searchParams.get('tab');
  const activeTab =
    visibleTabs.find((tab) => tab.id === requestedTab) ||
    visibleTabs.find((tab) => tab.id === defaultTab) ||
    visibleTabs[0];

  if (!activeTab) return null;

  const panelId = `workspace-panel-${activeTab.id}`;
  const handleSelect = (tabId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const currentIndex = visibleTabs.findIndex((tab) => tab.id === activeTab.id);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % visibleTabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + visibleTabs.length) % visibleTabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = visibleTabs.length - 1;
    else return;

    event.preventDefault();
    const nextTabId = visibleTabs[nextIndex].id;
    handleSelect(nextTabId);
    requestAnimationFrame(() => document.getElementById(`workspace-tab-${nextTabId}`)?.focus());
  };

  return (
    <section className="admin-workspace min-w-0 space-y-5 sm:space-y-6" aria-label={title}>
      <header className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">Admin workspace</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-[28px]">{title}</h1>
          {subtitle && <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600">{subtitle}</p>}
        </div>
        <span className="shrink-0 self-start rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 sm:self-auto">
          {visibleTabs.length} {visibleTabs.length === 1 ? 'section' : 'sections'}
        </span>
      </header>

      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-2 pt-2 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-3">
        <div className="min-w-0 flex-1">
        <div
          role="tablist"
          aria-label={`${title} sections`}
          className="grid grid-cols-2 gap-1 pb-2 sm:flex sm:flex-wrap"
        >
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                id={`workspace-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={isActive ? panelId : undefined}
                tabIndex={isActive ? 0 : -1}
                onKeyDown={handleTabKeyDown}
                onClick={() => handleSelect(tab.id)}
                className={[
                  'relative inline-flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-sm font-semibold transition-colors sm:px-3.5',
                  'focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600',
                  isActive
                    ? 'border-teal-100 bg-teal-50 text-teal-800'
                    : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                ].join(' ')}
              >
                {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        </div>
        <div id={`workspace-actions-${activeTab.id}`} className="flex shrink-0 items-center justify-end gap-2 pb-2 empty:hidden" />
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`workspace-tab-${activeTab.id}`}
        tabIndex={0}
        className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-4"
      >
        {activeTab.render()}
      </div>
    </section>
  );
};
