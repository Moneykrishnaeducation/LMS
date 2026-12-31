import React, { useId } from 'react';
import { LayoutGrid } from 'lucide-react';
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
  icon?: React.ComponentType<{ className?: string }>;
}

export const TabbedWorkspace: React.FC<TabbedWorkspaceProps> = ({
  title,
  subtitle,
  tabs,
  defaultTab,
  icon: HeroIcon,
}) => {
  const uid = useId().replace(/:/g, '');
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
    <section className="admin-workspace min-w-0 space-y-5" aria-label={title}>
      <header
        className="relative overflow-hidden rounded-2xl border border-emerald-200/80 px-5 py-5 shadow-[0_10px_28px_-10px_rgba(4,79,43,0.3)] sm:px-7 sm:py-6"
        style={{
          background:
            'linear-gradient(112deg, #e2f7eb 0%, #effaf3 24%, #b5e6c9 46%, #2fa269 70%, #076a3a 88%, #044c29 100%)',
        }}
      >
        {/* Top glossy edge highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-white/75 via-white/35 to-transparent"
        />

        {/* Diagonal geometric ribbon sheen */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 180"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full select-none"
        >
          <defs>
            <linearGradient id={`${uid}-ribbon-light`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#d8f5e4" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id={`${uid}-ribbon-mid`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1e9c5f" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#034826" stopOpacity="0.34" />
            </linearGradient>
            <linearGradient id={`${uid}-sil`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b8f0d0" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#0a7340" stopOpacity="0.14" />
            </linearGradient>
          </defs>
          <polygon points="360,0 500,0 385,180 245,180" fill={`url(#${uid}-ribbon-light)`} />
          <polygon points="550,0 645,0 535,180 440,180" fill={`url(#${uid}-ribbon-light)`} opacity="0.55" />
          <polygon points="620,0 790,0 680,180 510,180" fill={`url(#${uid}-ribbon-mid)`} opacity="0.4" />
          <polygon points="880,0 1200,0 1200,180 770,180" fill={`url(#${uid}-ribbon-mid)`} opacity="0.5" />
          <line x1="940" y1="0" x2="830" y2="180" stroke="#7de3ac" strokeOpacity="0.22" strokeWidth="2" />
          <line x1="1015" y1="0" x2="905" y2="180" stroke="#7de3ac" strokeOpacity="0.14" strokeWidth="1.5" />

          {/* Default translucent group silhouette when no custom HeroIcon is provided */}
          {!HeroIcon && (
            <g fill={`url(#${uid}-sil)`} className="hidden sm:block" transform="translate(835, 18)">
              <circle cx="38" cy="52" r="22" opacity="0.85" />
              <path d="M2 132c0-25 16-42 36-42s36 17 36 42v20H2z" opacity="0.72" />
              <circle cx="152" cy="52" r="22" opacity="0.85" />
              <path d="M116 132c0-25 16-42 36-42s36 17 36 42v20h-72z" opacity="0.72" />
              <circle cx="95" cy="36" r="28" />
              <path d="M46 130c0-30 22-50 49-50s49 20 49 50v26H46z" />
            </g>
          )}
        </svg>

        {/* Translucent watermark for domain-specific workspace icons */}
        {HeroIcon && (
          <HeroIcon
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-5 right-14 hidden h-36 w-36 rotate-[-8deg] select-none text-[#c8f5dc]/25 sm:block lg:right-24"
          />
        )}

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            {/* Glossy emerald shield emblem */}
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center sm:h-16 sm:w-16">
              <svg
                aria-hidden="true"
                viewBox="0 0 64 68"
                className="h-full w-full drop-shadow-[0_6px_14px_rgba(3,72,38,0.34)]"
              >
                <defs>
                  <linearGradient id={`${uid}-shield`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#149e5a" />
                    <stop offset="55%" stopColor="#086a3b" />
                    <stop offset="100%" stopColor="#034826" />
                  </linearGradient>
                  <linearGradient id={`${uid}-shield-rim`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6be0a9" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#05532d" stopOpacity="0.9" />
                  </linearGradient>
                </defs>
                <path
                  d="M32 3L8 12v18c0 17.5 10.6 29.7 24 35 13.4-5.3 24-17.5 24-35V12L32 3z"
                  fill={`url(#${uid}-shield)`}
                  stroke={`url(#${uid}-shield-rim)`}
                  strokeWidth="2.5"
                />
                <path
                  d="M32 8L12.5 15.2v14.6c0 14.3 8.4 24.4 19.5 29.1 11.1-4.7 19.5-14.8 19.5-29.1V15.2L32 8z"
                  fill="none"
                  stroke="#a4f4cb"
                  strokeOpacity="0.3"
                  strokeWidth="1.2"
                />
                {!HeroIcon && (
                  <>
                    <circle cx="23" cy="27" r="4.2" fill="#e9fff3" opacity="0.92" />
                    <path d="M16 40c0-4.2 3.1-7 7-7s7 2.8 7 7v1.5H16V40z" fill="#e9fff3" opacity="0.88" />
                    <circle cx="41" cy="27" r="4.2" fill="#e9fff3" opacity="0.92" />
                    <path d="M34 40c0-4.2 3.1-7 7-7s7 2.8 7 7v1.5H34V40z" fill="#e9fff3" opacity="0.88" />
                    <circle cx="32" cy="24" r="5.5" fill="#ffffff" />
                    <path d="M22.5 41.5c0-5.4 4.2-9 9.5-9s9.5 3.6 9.5 9V43h-19v-1.5z" fill="#ffffff" stroke="#086a3b" strokeWidth="1.2" />
                  </>
                )}
              </svg>
              {HeroIcon && (
                <HeroIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute h-6 w-6 -translate-y-0.5 text-white drop-shadow-[0_2px_4px_rgba(3,72,38,0.4)] sm:h-7 sm:w-7"
                />
              )}
            </div>

            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08683a]">
                <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-[#0a7a44]" />
                <span>Admin workspace</span>
              </p>
              <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-[30px] sm:leading-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 max-w-2xl text-xs font-medium leading-5 text-slate-800/85 sm:text-[13.5px]">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-white/90 bg-white/92 px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-[0_4px_12px_-4px_rgba(4,79,43,0.28)] backdrop-blur-xs sm:self-center">
            <LayoutGrid className="h-3.5 w-3.5 text-[#08683a]" aria-hidden="true" />
            <span>
              {visibleTabs.length} {visibleTabs.length === 1 ? 'section' : 'sections'}
            </span>
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-2.5 rounded-2xl border border-emerald-100/90 bg-white p-2 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.14)] sm:flex-row sm:items-center sm:justify-between sm:px-3 sm:py-2">
        <div className="min-w-0 flex-1">
          <div
            role="tablist"
            aria-label={`${title} sections`}
            className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2"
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
                    'relative inline-flex min-h-10 w-full min-w-0 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-all last:odd:col-span-2 sm:w-auto sm:gap-2 sm:px-5 sm:text-sm sm:last:odd:col-span-1',
                    'focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] focus-visible:ring-offset-2',
                    isActive
                      ? 'bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)]'
                      : 'text-slate-700 hover:bg-emerald-50 hover:text-[#075832]',
                  ].join(' ')}
                >
                  {Icon && (
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-[#0a6d3e]/75'}`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div
          id={`workspace-actions-${activeTab.id}`}
          className="flex shrink-0 items-center justify-end gap-2 border-t border-emerald-100/80 pt-2 empty:hidden sm:border-t-0 sm:pt-0"
        />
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
