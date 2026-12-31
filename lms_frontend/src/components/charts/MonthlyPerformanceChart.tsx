import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { MonthlyAnalyticsSummary, MonthlyCourseData } from '../../types';

export type ChartMetric = 'enrollments' | 'completion';
export type ChartPeriod = '6m' | '12m';

interface MonthlyPerformanceChartProps {
  monthlyData: MonthlyCourseData[];
  monthlySummary: MonthlyAnalyticsSummary | null;
  selectedMetric: ChartMetric;
  onMetricChange: (metric: ChartMetric) => void;
  selectedPeriod: ChartPeriod;
  onPeriodChange: (period: ChartPeriod) => void;
  loading?: boolean;
  refreshing?: boolean;
}

const DEFAULT_SVG_WIDTH = 820;
const SVG_HEIGHT = 240;
const PAD_LEFT = 32;
const PAD_RIGHT = 12;
const PAD_TOP = 24;
const PAD_BOTTOM = 36;
const PLOT_H = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;
const BASE_Y = PAD_TOP + PLOT_H;

function getNiceCeiling(maxVal: number, isPercent: boolean): number {
  if (isPercent) return 100;
  if (maxVal <= 0) return 4;
  if (maxVal <= 4) return 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const normalized = maxVal / magnitude;
  let nice: number;
  if (normalized <= 1.2) nice = 1.2;
  else if (normalized <= 2) nice = 2;
  else if (normalized <= 4) nice = 4;
  else if (normalized <= 5) nice = 5;
  else if (normalized <= 8) nice = 8;
  else nice = 10;
  return Math.max(4, Math.ceil((nice * magnitude) / 4) * 4);
}

function buildSmoothPath(points: { x: number; y: number }[]): {
  linePath: string;
  areaPath: string;
} {
  if (points.length === 0) return { linePath: '', areaPath: '' };
  if (points.length === 1) {
    const p = points[0];
    return {
      linePath: `M ${p.x} ${p.y}`,
      areaPath: '',
    };
  }

  let linePath = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const cpX = (curr.x + next.x) / 2;
    linePath += ` C ${cpX} ${curr.y}, ${cpX} ${next.y}, ${next.x} ${next.y}`;
  }

  const first = points[0];
  const last = points[points.length - 1];
  const areaPath = `${linePath} L ${last.x} ${BASE_Y} L ${first.x} ${BASE_Y} Z`;
  return { linePath, areaPath };
}

export const MonthlyPerformanceChart: React.FC<MonthlyPerformanceChartProps> = ({
  monthlyData,
  monthlySummary,
  selectedMetric,
  onMetricChange,
  selectedPeriod,
  onPeriodChange,
  loading = false,
  refreshing = false,
}) => {
  const [activeHoverIndex, setActiveHoverIndex] = useState<number | null>(null);
  const [svgWidth, setSvgWidth] = useState<number>(DEFAULT_SVG_WIDTH);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const gradientId = useId().replace(/:/g, '');

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.max(320, Math.round(el.clientWidth));
      setSvgWidth((prev) => (prev === next ? prev : next));
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [monthlyData.length]);

  const plotW = Math.max(120, svgWidth - PAD_LEFT - PAD_RIGHT);

  const isPercent = selectedMetric === 'completion';

  const chartStats = useMemo(() => {
    const values = monthlyData.map((d) =>
      isPercent ? d.completionRate : d.enrollments
    );
    const maxVal = values.length ? Math.max(...values, 0) : 0;
    const sumVal = values.reduce((a, b) => a + b, 0);
    const avgVal = values.length ? Math.round(sumVal / values.length) : 0;
    const hasActivity = values.some((v) => v > 0);
    const peakIndex = hasActivity ? values.indexOf(maxVal) : -1;
    const peakMonth =
      peakIndex >= 0 ? monthlyData[peakIndex]?.shortMonth || 'N/A' : 'N/A';

    return { values, maxVal, sumVal, avgVal, hasActivity, peakMonth };
  }, [monthlyData, isPercent]);

  const ceiling = useMemo(
    () => getNiceCeiling(chartStats.maxVal, isPercent),
    [chartStats.maxVal, isPercent]
  );

  const ticks = useMemo(() => {
    return [1, 0.75, 0.5, 0.25, 0].map((ratio) => ({
      ratio,
      value: Math.round(ceiling * ratio),
      y: BASE_Y - PLOT_H * ratio,
    }));
  }, [ceiling]);

  const geometry = useMemo(() => {
    if (monthlyData.length === 0) {
      return { points: [], linePath: '', areaPath: '' };
    }

    const points = monthlyData.map((d, idx) => {
      const value = isPercent ? d.completionRate : d.enrollments;
      const ratio = ceiling > 0 ? Math.min(1, Math.max(0, value / ceiling)) : 0;
      const x =
        monthlyData.length === 1
          ? PAD_LEFT + plotW / 2
          : PAD_LEFT + (idx / (monthlyData.length - 1)) * plotW;
      const y = BASE_Y - ratio * PLOT_H;
      return { x, y, value, data: d };
    });

    const { linePath, areaPath } = buildSmoothPath(points);
    return { points, linePath, areaPath };
  }, [monthlyData, isPercent, ceiling, plotW]);

  const activePoint =
    activeHoverIndex !== null ? geometry.points[activeHoverIndex] ?? null : null;

  const displayPeakMonth =
    chartStats.hasActivity
      ? (isPercent
          ? chartStats.peakMonth
          : (monthlySummary?.peak_month && monthlySummary.peak_month !== 'N/A'
              ? monthlySummary.peak_month
              : chartStats.peakMonth))
      : 'N/A';

  const forecastGrowth = monthlySummary?.forecast_growth;

  return (
    <div className="bg-white rounded-[26px] border border-[#dcece1] shadow-[0_8px_24px_-12px_rgba(4,90,38,0.14)] p-6 sm:p-8 space-y-6">
      {/* Chart Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#dff5e6] text-[#057a34]">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight leading-snug">
                Monthly Course Performance &amp; Enrollment Trajectory
              </h3>
              <p className="text-xs text-slate-500">
                Showing course enrollments and completion trends for the selected period.
              </p>
            </div>
          </div>
        </div>

        {/* Metric & Period Toggle Pills */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 rounded-full bg-slate-100 border border-slate-200/80 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onMetricChange('enrollments')}
              className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                selectedMetric === 'enrollments'
                  ? 'bg-gradient-to-r from-[#047a32] to-[#12a346] text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-[#046c2f]'
              }`}
            >
              Enrollments
            </button>
            <button
              type="button"
              onClick={() => onMetricChange('completion')}
              className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                selectedMetric === 'completion'
                  ? 'bg-gradient-to-r from-[#047a32] to-[#12a346] text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-[#046c2f]'
              }`}
            >
              Avg Progress (%)
            </button>
          </div>

          <div className="inline-flex p-1 rounded-full bg-slate-100 border border-slate-200/80 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onPeriodChange('6m')}
              disabled={loading || refreshing}
              className={`px-3 py-1.5 rounded-full transition-all cursor-pointer ${
                selectedPeriod === '6m'
                  ? 'bg-[#046c2f] text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-[#046c2f]'
              }`}
            >
              Last 6M
            </button>
            <button
              type="button"
              onClick={() => onPeriodChange('12m')}
              disabled={loading || refreshing}
              className={`px-3 py-1.5 rounded-full transition-all cursor-pointer ${
                selectedPeriod === '12m'
                  ? 'bg-[#046c2f] text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-[#046c2f]'
              }`}
            >
              Full 12M
            </button>
          </div>
        </div>
      </div>

      {/* Responsive SVG Area/Line Chart */}
      <div className="relative select-none">
        {loading && monthlyData.length === 0 ? (
          <div className="h-64 w-full flex items-center justify-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs font-medium text-slate-400">
            Loading monthly telemetry...
          </div>
        ) : monthlyData.length === 0 ? (
          <div className="h-64 w-full flex flex-col items-center justify-center gap-2 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-slate-400">
            <BarChart3 className="w-7 h-7 text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">No monthly course data recorded yet.</p>
            <p className="text-[11px] text-slate-400">Trends appear automatically as learners enroll.</p>
          </div>
        ) : (
          <div ref={chartContainerRef} className="relative w-full">
            {/* Hover Tooltip */}
            {activePoint && (
              <div
                className="absolute z-30 pointer-events-none transition-all duration-150 ease-out"
                style={{
                  left: `clamp(110px, ${(activePoint.x / svgWidth) * 100}%, calc(100% - 110px))`,
                  top: `${Math.max(0, (activePoint.y / SVG_HEIGHT) * 100)}%`,
                  transform:
                    activePoint.y < 105
                      ? 'translate(-50%, 16px)'
                      : 'translate(-50%, calc(-100% - 12px))',
                }}
              >
                <div className="bg-slate-900/95 text-white p-3 rounded-2xl shadow-xl text-xs backdrop-blur-md border border-slate-700 min-w-[205px]">
                  <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-slate-800">
                    <span className="font-bold text-slate-100 whitespace-nowrap">
                      {activePoint.data.month} {activePoint.data.year}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${
                        activePoint.data.growth >= 0
                          ? 'bg-emerald-950 text-emerald-400'
                          : 'bg-rose-950 text-rose-400'
                      }`}
                    >
                      {activePoint.data.growth >= 0 ? '+' : ''}
                      {activePoint.data.growth}% MoM
                    </span>
                  </div>
                  <div className="space-y-1 pt-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-400">
                        {isPercent ? 'Avg Progress:' : 'Course Enrollments:'}
                      </span>
                      <span className="font-black text-teal-400 text-sm">
                        {isPercent
                          ? `${activePoint.data.completionRate}%`
                          : activePoint.data.enrollments.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-[11px]">
                      <span className="text-slate-400">Active Learners:</span>
                      <span className="font-semibold text-slate-200">
                        {activePoint.data.activeLearners}
                      </span>
                    </div>
                    {activePoint.data.topCourse && activePoint.data.topCourse !== 'N/A' && (
                      <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800 truncate">
                        Top Course:{' '}
                        <span className="text-amber-300 font-medium">
                          {activePoint.data.topCourse}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Empty-period subtle hint */}
            {!chartStats.hasActivity && (
              <div className="pointer-events-none absolute inset-x-0 top-[38%] z-10 flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-slate-500 shadow-xs">
                  No {isPercent ? 'progress' : 'enrollment'} activity recorded for this period yet
                </span>
              </div>
            )}

            <svg
              role="group"
              aria-label={`Monthly ${isPercent ? 'average progress' : 'enrollment'} trajectory`}
              viewBox={`0 0 ${svgWidth} ${SVG_HEIGHT}`}
              className={`w-full h-[240px] overflow-visible transition-opacity ${
                refreshing ? 'opacity-60' : 'opacity-100'
              }`}
              preserveAspectRatio="none"
              onMouseLeave={() => setActiveHoverIndex(null)}
            >
              <defs>
                <linearGradient id={`area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#12a346" stopOpacity="0.24" />
                  <stop offset="85%" stopColor="#12a346" stopOpacity="0.03" />
                  <stop offset="100%" stopColor="#12a346" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y-Axis Labels */}
              {ticks.map((tick) => (
                <g key={tick.ratio}>
                  <line
                    x1={PAD_LEFT}
                    y1={tick.y}
                    x2={svgWidth - PAD_RIGHT}
                    y2={tick.y}
                    stroke={tick.ratio === 0 ? '#cbd5e1' : '#e2e8f0'}
                    strokeWidth={tick.ratio === 0 ? 1.2 : 1}
                    strokeDasharray={tick.ratio === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={PAD_LEFT - 8}
                    y={tick.y + 4}
                    fill="#94a3b8"
                    fontSize="11"
                    fontWeight="500"
                    textAnchor="end"
                  >
                    {isPercent ? `${tick.value}%` : tick.value.toLocaleString()}
                  </text>
                </g>
              ))}

              {/* Active Vertical Guide Line */}
              {activePoint && (
                <line
                  x1={activePoint.x}
                  y1={PAD_TOP}
                  x2={activePoint.x}
                  y2={BASE_Y}
                  stroke="#047a32"
                  strokeOpacity="0.28"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
              )}

              {/* Area Fill */}
              {geometry.areaPath && (
                <path
                  d={geometry.areaPath}
                  fill={`url(#area-${gradientId})`}
                />
              )}

              {/* Smooth Curve Line */}
              {geometry.linePath && (
                <path
                  d={geometry.linePath}
                  fill="none"
                  stroke="#088738"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Data Points, X-Axis Labels, and Hit Targets */}
              {geometry.points.map((pt, idx) => {
                const isHovered = activeHoverIndex === idx;
                const stepW =
                  geometry.points.length > 1
                    ? plotW / (geometry.points.length - 1)
                    : plotW;
                return (
                  <g
                    key={`${pt.data.month}-${pt.data.year}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${pt.data.month} ${pt.data.year}: ${pt.value}${isPercent ? '%' : ' enrollments'}`}
                    className="cursor-pointer focus:outline-none"
                    onMouseEnter={() => setActiveHoverIndex(idx)}
                    onFocus={() => setActiveHoverIndex(idx)}
                    onBlur={() => setActiveHoverIndex(null)}
                    onClick={() => setActiveHoverIndex(idx)}
                  >
                    <rect
                      x={pt.x - stepW / 2}
                      y={PAD_TOP}
                      width={stepW}
                      height={PLOT_H + PAD_BOTTOM}
                      fill="transparent"
                    />

                    {/* Highlight halo on hover */}
                    {isHovered && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={10}
                        fill="#12a346"
                        fillOpacity="0.16"
                      />
                    )}

                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 5.5 : 3.5}
                      fill={isHovered ? '#046c2f' : '#0b8f3c'}
                      stroke="#ffffff"
                      strokeWidth={isHovered ? 2.5 : 2}
                    />

                    {/* X-Axis Month Label */}
                    <text
                      x={pt.x}
                      y={BASE_Y + 22}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight={isHovered ? '700' : '600'}
                      fill={isHovered ? '#046c2f' : '#64748b'}
                    >
                      {pt.data.shortMonth}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Telemetry Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
        <div className="p-3.5 rounded-2xl bg-[#f4fbf6] border border-[#dcefe2]">
          <span className="text-[11px] font-medium text-slate-500 block">Peak Month</span>
          <span className="text-sm font-bold text-slate-900 mt-0.5 block">
            {displayPeakMonth}
          </span>
          <span className="text-[10px] text-[#057a34] font-semibold">
            {chartStats.hasActivity
              ? isPercent
                ? 'Highest avg progress'
                : 'Highest course volume'
              : 'No activity yet'}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#f4fbf6] border border-[#dcefe2]">
          <span className="text-[11px] font-medium text-slate-500 block">Monthly Average</span>
          <span className="text-sm font-bold text-slate-900 mt-0.5 block">
            {isPercent
              ? `${chartStats.avgVal}%`
              : `${(monthlySummary?.avg_monthly_enrollments ?? chartStats.avgVal).toLocaleString()} enrollments`}
          </span>
          <span className="text-[10px] text-[#057a34] font-semibold">Calculated in API</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#f4fbf6] border border-[#dcefe2]">
          <span className="text-[11px] font-medium text-slate-500 block">
            {isPercent ? 'Average Overall' : 'Total Volume'}
          </span>
          <span className="text-sm font-bold text-slate-900 mt-0.5 block">
            {isPercent
              ? `${monthlySummary?.avg_completion_rate ?? chartStats.avgVal}%`
              : `${(monthlySummary?.total_enrollments ?? chartStats.sumVal).toLocaleString()} enrollments`}
          </span>
          <span className="text-[10px] text-[#057a34] font-semibold">
            Over {selectedPeriod === '6m' ? '6' : '12'} months
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#f4fbf6] border border-[#dcefe2]">
          <span className="text-[11px] font-medium text-slate-500 block">Forecast Growth</span>
          <span
            className={`text-sm font-bold mt-0.5 block ${
              forecastGrowth !== undefined && forecastGrowth < 0
                ? 'text-rose-600'
                : 'text-[#057a34]'
            }`}
          >
            {forecastGrowth !== undefined
              ? `${forecastGrowth >= 0 ? '+' : ''}${forecastGrowth}% Projected`
              : 'Steady Trajectory'}
          </span>
          <span className="text-[10px] text-slate-500 font-medium">Cohort velocity</span>
        </div>
      </div>
    </div>
  );
};
