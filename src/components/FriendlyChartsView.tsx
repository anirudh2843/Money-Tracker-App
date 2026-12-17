import { useState } from 'react';
import type {
  CategoryBreakdownItem,
  DailySeriesPoint,
  MonthlySummary,
  YearlySummary,
} from '../types/finance';
import { formatINR, formatMonthLabel } from '../utils/financeMath';

interface FriendlyChartsViewProps {
  selectedMonth: string;
  summary: MonthlySummary;
  yearlySummary: YearlySummary;
  expenseBreakdown: CategoryBreakdownItem[];
  dailySeries: DailySeriesPoint[];
  privacyMode: boolean;
  currencySymbol: string;
  onOpenAdd: () => void;
}

export function FriendlyChartsView({
  selectedMonth,
  summary,
  yearlySummary,
  expenseBreakdown,
  dailySeries,
  privacyMode,
  currencySymbol,
  onOpenAdd,
}: FriendlyChartsViewProps) {
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);
  const [barMode, setBarMode] = useState<'month' | 'year'>('month');
  const [activeBarLabel, setActiveBarLabel] = useState<string | null>(null);

  const fmt = (val: number) => formatINR(val, privacyMode, currencySymbol);
  const activeCategories = expenseBreakdown.filter((item) => item.total > 0);
  const hoveredCat = activeCategories.find((item) => item.category.id === hoveredCatId) || null;

  const splitDenom = Math.max(summary.totalIncome, summary.totalExpenses, 1);
  const spentWidthPct = Math.min(100, (summary.totalExpenses / splitDenom) * 100);
  const savedAmount = Math.max(0, summary.netSavings);
  const savedWidthPct = summary.totalIncome > 0 ? Math.min(100, (savedAmount / splitDenom) * 100) : 0;

  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  let offsetAccumulator = 0;

  const maxDaily = Math.max(...dailySeries.map((d) => d.expense), 100);
  const maxYearly = Math.max(...yearlySummary.monthlySeries.map((m) => m.expense), 100);

  const hasAnyData = summary.totalExpenses > 0 || summary.totalIncome > 0;

  return (
    <div className="space-y-6">
      {/* 1. Open Money Picture (Earned vs Spent vs Saved) */}
      <section
        aria-label="Income, spending, and savings visual bar"
        className="rounded-3xl border border-blue-100/90 bg-white/95 p-5 shadow-[0_4px_20px_-6px_rgba(37,99,235,0.1)] sm:p-6 dark:border-slate-800 dark:bg-[#131C31]"
      >
        <div>
          <h1 className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Money Picture · {formatMonthLabel(selectedMonth)}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            What came in, what went out, and what stayed
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-8 sm:divide-x sm:divide-blue-100 dark:sm:divide-slate-800">
          <div className="sm:pr-2">
            <span className="text-xs font-semibold text-[#008E4B] dark:text-[#22C55E]">
              Received (Income)
            </span>
            <p className="mt-0.5 font-mono text-2xl font-bold text-[#00A859] dark:text-[#22C55E] tabular-nums">
              {fmt(summary.totalIncome)}
            </p>
          </div>

          <div className="sm:pl-8">
            <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
              Spent
            </span>
            <p className="mt-0.5 font-mono text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              {fmt(summary.totalExpenses)}
            </p>
          </div>

          <div className="sm:pl-8">
            <span className="text-xs font-semibold text-[#1A73E8] dark:text-blue-400">
              {summary.netSavings >= 0 ? 'Saved' : 'Overspent'}
            </span>
            <p className="mt-0.5 font-mono text-2xl font-bold text-[#1A73E8] dark:text-blue-400 tabular-nums">
              {fmt(Math.abs(summary.netSavings))}
            </p>
          </div>
        </div>

        {hasAnyData && (
          <div className="mt-6">
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-blue-50 dark:bg-slate-800">
              {spentWidthPct > 0 && (
                <div
                  className="h-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${spentWidthPct}%` }}
                  title={`Spent ${fmt(summary.totalExpenses)}`}
                />
              )}
              {savedWidthPct > 0 && (
                <div
                  className="h-full bg-[#00A859] transition-all duration-300"
                  style={{ width: `${savedWidthPct}%` }}
                  title={`Saved ${fmt(savedAmount)}`}
                />
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Spent ({fmt(summary.totalExpenses)}) · Saved ({fmt(savedAmount)})
              </span>
              {summary.totalIncome > 0 && (
                <span className="font-mono font-semibold text-[#008E4B] dark:text-[#22C55E] tabular-nums">
                  {summary.savingsRate.toFixed(0)}% saved
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 2. Multi-Color Category Donut & Progress Bars */}
      <section
        aria-label="Category spending chart"
        className="rounded-3xl border border-blue-100/90 bg-white/95 p-5 shadow-[0_4px_20px_-6px_rgba(37,99,235,0.1)] sm:p-6 dark:border-slate-800 dark:bg-[#131C31]"
      >
        <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          Where Your Money Went
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Tap or hover a slice to inspect each category
        </p>

        {activeCategories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              No expenses added for {formatMonthLabel(selectedMonth)} yet.
            </p>
            <button
              type="button"
              onClick={onOpenAdd}
              className="mt-4 min-h-[44px] rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Add Your First Expense
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 items-center gap-8 md:grid-cols-12">
            <div className="flex justify-center md:col-span-5">
              <div className="relative h-56 w-56">
                <svg
                  data-testid="category-donut-svg"
                  viewBox="0 0 200 200"
                  className="h-full w-full -rotate-90"
                  role="img"
                  aria-label="Category spending donut chart"
                >
                  <circle
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="none"
                    strokeWidth="26"
                    className="stroke-slate-100 dark:stroke-slate-800"
                  />
                  {activeCategories.map((item) => {
                    const ratio = summary.totalExpenses > 0 ? item.total / summary.totalExpenses : 0;
                    const dashLength = Math.max(3, ratio * circumference - 3);
                    const dashOffset = -offsetAccumulator;
                    offsetAccumulator += ratio * circumference;
                    const dimmed = hoveredCatId !== null && hoveredCatId !== item.category.id;

                    return (
                      <circle
                        key={item.category.id}
                        cx="100"
                        cy="100"
                        r={radius}
                        fill="none"
                        stroke={item.category.color}
                        strokeWidth={hoveredCatId === item.category.id ? 30 : 26}
                        strokeDasharray={`${dashLength} ${circumference}`}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="round"
                        className="cursor-pointer transition-all duration-150"
                        style={{ opacity: dimmed ? 0.3 : 1 }}
                        onMouseEnter={() => setHoveredCatId(item.category.id)}
                        onMouseLeave={() => setHoveredCatId(null)}
                        onClick={() =>
                          setHoveredCatId((cur) =>
                            cur === item.category.id ? null : item.category.id,
                          )
                        }
                      />
                    );
                  })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                  <span className="max-w-[110px] truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                    {hoveredCat ? hoveredCat.category.name : 'Total Spent'}
                  </span>
                  <span className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {fmt(hoveredCat ? hoveredCat.total : summary.totalExpenses)}
                  </span>
                  {hoveredCat && (
                    <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {hoveredCat.sharePercent.toFixed(0)}%
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4 md:col-span-7">
              {activeCategories.map((item) => (
                <div
                  key={item.category.id}
                  onMouseEnter={() => setHoveredCatId(item.category.id)}
                  onMouseLeave={() => setHoveredCatId(null)}
                  className="cursor-pointer rounded-xl px-2.5 py-2 transition-all duration-150 hover:translate-x-1 hover:bg-slate-50 dark:hover:bg-slate-900"
                >
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-md"
                        style={{ backgroundColor: item.category.color }}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {item.category.name}
                      </span>
                    </div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {fmt(item.total)}{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        ({item.sharePercent.toFixed(0)}%)
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${Math.max(4, item.sharePercent)}%`,
                        backgroundColor: item.category.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Open Daily / Yearly Bar Chart */}
      <section
        aria-label="Spending bar chart"
        className="rounded-3xl border border-blue-100/90 bg-white/95 p-5 shadow-[0_4px_20px_-6px_rgba(37,99,235,0.1)] sm:p-6 dark:border-slate-800 dark:bg-[#131C31]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              {barMode === 'month' ? 'Daily Spending' : `Year ${yearlySummary.year} Spending`}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {activeBarLabel ||
                (barMode === 'month'
                  ? 'Tap or hover any day to see the amount'
                  : 'Month-by-month spending across the year')}
            </p>
          </div>

          <div
            className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
            role="group"
            aria-label="Chart time period"
          >
            <button
              type="button"
              onClick={() => {
                setBarMode('month');
                setActiveBarLabel(null);
              }}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                barMode === 'month'
                  ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-950 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => {
                setBarMode('year');
                setActiveBarLabel(null);
              }}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                barMode === 'year'
                  ? 'bg-white text-orange-600 shadow-xs dark:bg-slate-950 dark:text-orange-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              This Year
            </button>
          </div>
        </div>

        {barMode === 'month' ? (
          <div className="mt-6">
            <div className="flex h-48 items-end gap-1 sm:gap-1.5">
              {dailySeries.map((pt) => {
                const heightPct = pt.expense > 0 ? Math.max(8, (pt.expense / maxDaily) * 100) : 3;
                const label = `Day ${pt.day}: ${fmt(pt.expense)}`;
                return (
                  <button
                    key={pt.date}
                    type="button"
                    aria-label={label}
                    onMouseEnter={() => setActiveBarLabel(label)}
                    onFocus={() => setActiveBarLabel(label)}
                    onClick={() => setActiveBarLabel(label)}
                    onMouseLeave={() => setActiveBarLabel(null)}
                    className="flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                  >
                    <div
                      className={`w-full rounded-t-lg transition-colors duration-150 ${
                        pt.expense > 0
                          ? 'bg-orange-500 hover:bg-rose-500 dark:bg-orange-500 dark:hover:bg-rose-400'
                          : 'bg-slate-100 dark:bg-slate-800'
                      }`}
                      style={{ height: `${Math.min(100, heightPct)}%` }}
                    />
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between font-mono text-xs text-slate-400 tabular-nums">
              <span>1</span>
              <span>8</span>
              <span>15</span>
              <span>22</span>
              <span>{dailySeries.length}</span>
            </div>
          </div>
        ) : (
          <div className="mt-6">
            <div className="flex h-48 items-end gap-2 sm:gap-3">
              {yearlySummary.monthlySeries.map((pt) => {
                const heightPct = pt.expense > 0 ? Math.max(8, (pt.expense / maxYearly) * 100) : 4;
                const label = `${pt.label} ${yearlySummary.year}: ${fmt(pt.expense)}`;
                return (
                  <button
                    key={pt.monthKey}
                    type="button"
                    aria-label={label}
                    onMouseEnter={() => setActiveBarLabel(label)}
                    onFocus={() => setActiveBarLabel(label)}
                    onClick={() => setActiveBarLabel(label)}
                    onMouseLeave={() => setActiveBarLabel(null)}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-1.5 focus:outline-none"
                  >
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className={`w-full rounded-t-xl transition-colors duration-150 ${
                          pt.expense > 0
                            ? 'bg-blue-600 hover:bg-violet-600 dark:bg-blue-500 dark:hover:bg-violet-400'
                            : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                        style={{ height: `${Math.min(100, heightPct)}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {pt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
