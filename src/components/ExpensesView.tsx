import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2, Wallet } from 'lucide-react';
import type { BankAccount, Category, MonthlySummary, Transaction } from '../types/finance';
import { formatINR, formatMonthLabel, formatShortDate } from '../utils/financeMath';

interface ExpensesViewProps {
  selectedMonth: string;
  summary: MonthlySummary;
  transactions: Transaction[];
  categories: Category[];
  accounts: BankAccount[];
  searchQuery: string;
  privacyMode: boolean;
  currencySymbol: string;
  onSearchChange: (q: string) => void;
  onShiftMonth: (delta: -1 | 1) => void;
  onOpenAdd: (defaultType?: 'expense' | 'income') => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

export function ExpensesView({
  selectedMonth,
  summary,
  transactions,
  categories,
  accounts,
  searchQuery,
  privacyMode,
  currencySymbol,
  onSearchChange,
  onShiftMonth,
  onOpenAdd,
  onEdit,
  onDelete,
}: ExpensesViewProps) {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const fmt = (val: number) => formatINR(val, privacyMode, currencySymbol);

  const hasBudget = summary.overallBudgetLimit > 0;
  const budgetPct = hasBudget ? Math.min(100, summary.budgetUtilization) : 0;

  const flowDenom = Math.max(summary.totalIncome, summary.totalExpenses, 1);
  const spentPct = Math.min(100, (summary.totalExpenses / flowDenom) * 100);
  const savedPct = summary.totalIncome > 0 ? Math.min(100, (Math.max(0, summary.netSavings) / flowDenom) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Monthly Overview Panel on Soft Sky-Blue & Warm Yellow Accent Canvas */}
      <section
        aria-label="Monthly overview"
        className="rounded-3xl border border-blue-100/90 bg-white/95 p-5 shadow-[0_4px_20px_-6px_rgba(37,99,235,0.12)] sm:p-7 dark:border-slate-800 dark:bg-[#131C31]"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <button
              type="button"
              onClick={() => onShiftMonth(-1)}
              aria-label="Previous month"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-blue-50/50 text-slate-600 transition-all duration-150 hover:-translate-y-0.5 hover:bg-blue-100/60 hover:text-slate-900 active:translate-y-0 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:text-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h1 className="px-3 font-display text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-white whitespace-nowrap">
              {formatMonthLabel(selectedMonth)}
            </h1>
            <button
              type="button"
              onClick={() => onShiftMonth(1)}
              aria-label="Next month"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-blue-50/50 text-slate-600 transition-all duration-150 hover:-translate-y-0.5 hover:bg-blue-100/60 hover:text-slate-900 active:translate-y-0 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:text-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
            <button
              type="button"
              onClick={() => onOpenAdd('income')}
              className="group inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#00A859] px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_16px_-4px_rgba(0,168,89,0.4)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#00944E] active:translate-y-0 whitespace-nowrap shrink-0"
            >
              <ArrowDownLeft
                className="h-4 w-4 transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:translate-y-0.5"
                aria-hidden="true"
              />
              <span>Add Income</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAdd('expense')}
              className="group inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#1A73E8] px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_16px_-4px_rgba(26,115,232,0.4)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#1565C0] active:translate-y-0 whitespace-nowrap shrink-0"
            >
              <Plus
                className="h-4 w-4 transition-transform duration-150 group-hover:rotate-90"
                aria-hidden="true"
              />
              <span>Add Expense</span>
            </button>
          </div>
        </div>

        <div className="mt-7 flex flex-col gap-6 border-t border-blue-50 pt-6 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800/80">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Spent this month</span>
            </div>
            <p
              data-testid="monthly-spent-value"
              className="mt-1.5 font-mono text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white tabular-nums"
            >
              {fmt(summary.totalExpenses)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 sm:gap-7">
            <div>
              <span className="text-xs font-semibold text-[#008E4B] dark:text-[#22C55E]">
                Received
              </span>
              <p
                data-testid="monthly-income-value"
                className="mt-0.5 font-mono text-xl font-bold text-[#00A859] dark:text-[#22C55E] tabular-nums"
              >
                {fmt(summary.totalIncome)}
              </p>
            </div>

            <div className="border-l border-blue-100 pl-5 sm:pl-6 dark:border-slate-800">
              <span className="text-xs font-semibold text-[#1A73E8] dark:text-blue-400">
                Money Left
              </span>
              <p
                data-testid="monthly-left-value"
                className={`mt-0.5 font-mono text-xl font-bold tabular-nums ${
                  summary.remainingBalance >= 0
                    ? 'text-[#1A73E8] dark:text-blue-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {fmt(summary.remainingBalance)}
              </p>
            </div>

            <div className="rounded-xl bg-[#FEF9C3]/80 px-4 py-2 dark:bg-amber-950/35">
              <span className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                Today
              </span>
              <p className="mt-0.5 font-mono text-lg font-bold text-amber-950 dark:text-amber-200 tabular-nums">
                {fmt(summary.todaySpend)}
              </p>
            </div>
          </div>
        </div>

        {(summary.totalExpenses > 0 || summary.totalIncome > 0 || hasBudget) && (
          <div className="mt-6 space-y-3 border-t border-blue-50 pt-4 dark:border-slate-800/80">
            {(summary.totalExpenses > 0 || summary.totalIncome > 0) && (
              <div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-blue-50 dark:bg-slate-800">
                  {spentPct > 0 && (
                    <div
                      className="h-full bg-rose-500 transition-all duration-200"
                      style={{ width: `${spentPct}%` }}
                    />
                  )}
                  {savedPct > 0 && (
                    <div
                      className="h-full bg-[#00A859] transition-all duration-200"
                      style={{ width: `${savedPct}%` }}
                    />
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Spent vs Saved</span>
                  <span className="font-mono tabular-nums">
                    {summary.transactionCount} {summary.transactionCount === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
              </div>
            )}

            {hasBudget && (
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    Monthly Budget: {fmt(summary.totalExpenses)} of {fmt(summary.overallBudgetLimit)}
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      summary.budgetStatus === 'exceeded'
                        ? 'text-rose-600 dark:text-rose-400'
                        : summary.budgetStatus === 'approaching'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#1A73E8] dark:text-blue-400'
                    }`}
                  >
                    {summary.budgetUtilization.toFixed(0)}% used
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-blue-50 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      summary.budgetStatus === 'exceeded'
                        ? 'bg-rose-500'
                        : summary.budgetStatus === 'approaching'
                          ? 'bg-amber-500'
                          : 'bg-[#1A73E8]'
                    }`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Clean Uncluttered Transactions Section */}
      <section aria-label="Monthly transactions list">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Transactions
          </h2>
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search transactions"
              placeholder="Search notes, category, bank..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-blue-100 bg-white py-2 pl-10 pr-4 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 transition-all duration-150 focus:border-[#1A73E8] focus:ring-4 focus:ring-blue-500/10 focus:outline-none dark:border-slate-800 dark:bg-[#131C31] dark:text-slate-100"
            />
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-3xl border border-blue-100/90 bg-white/95 px-6 py-12 text-center shadow-2xs dark:border-slate-800 dark:bg-[#131C31]">
            <div className="flex items-center -space-x-2" aria-hidden="true">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1A73E8] text-white shadow-md shadow-blue-500/25">
                <Wallet className="h-5 w-5" />
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#00A859] text-white shadow-md shadow-emerald-500/25">
                <ArrowDownLeft className="h-5 w-5" />
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F59E0B] text-white shadow-md shadow-amber-500/25">
                <ArrowUpRight className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-5 text-base font-bold text-slate-900 dark:text-white">
              {searchQuery.trim()
                ? 'Nothing matches your search'
                : `Start tracking ${formatMonthLabel(selectedMonth)}`}
            </p>
            <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              {searchQuery.trim()
                ? 'Try a different keyword or clear the search box.'
                : 'Add your daily expenses or received money with custom categories, bank accounts, and personal notes.'}
            </p>
            <div className="mt-6 flex items-center gap-3">
              {searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="min-h-[44px] rounded-xl border border-blue-100 bg-blue-50/70 px-5 py-2 text-sm font-semibold text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:bg-blue-100/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Clear Search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAdd('expense')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1A73E8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_-4px_rgba(26,115,232,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#1565C0] active:translate-y-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add First Expense</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {transactions.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              const acc = accountMap.get(tx.accountId);
              const isIncome = tx.type === 'income';
              const initial = (cat?.name || 'O').slice(0, 1).toUpperCase();

              return (
                <li
                  key={tx.id}
                  data-testid="transaction-item"
                  className="rounded-2xl border border-blue-100/90 bg-white px-4 py-3.5 shadow-[0_2px_10px_-3px_rgba(37,99,235,0.07)] transition-all duration-150 hover:border-blue-200 dark:border-slate-800 dark:bg-[#131C31] dark:hover:border-slate-700"
                >
                  {/* Row 1: Icon + Title + Amount cleanly on one full-width row */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {isIncome ? (
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F9EE] text-[#00A859] dark:bg-emerald-950/60 dark:text-[#22C55E]"
                          aria-hidden="true"
                        >
                          <ArrowDownLeft className="h-5 w-5" strokeWidth={2.4} />
                        </div>
                      ) : (
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                          style={{ backgroundColor: cat?.color || '#1A73E8' }}
                          aria-hidden="true"
                        >
                          {initial}
                        </div>
                      )}
                      <p className="truncate text-[15px] font-semibold text-slate-900 dark:text-white">
                        {tx.purpose}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 whitespace-nowrap font-mono text-base font-bold tabular-nums ${
                        isIncome
                          ? 'text-[#00A859] dark:text-[#22C55E]'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {fmt(tx.amount)}
                    </span>
                  </div>

                  {/* Optional Note */}
                  {tx.notes && (
                    <p className="mt-1 pl-[52px] line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                      {tx.notes}
                    </p>
                  )}

                  {/* Row 2: Unboxed Single-Line Metadata + Compact Edit/Delete Controls */}
                  <div className="mt-1.5 flex items-center justify-between gap-2 pl-[52px]">
                    <p className="min-w-0 truncate text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className={
                          isIncome
                            ? 'font-semibold text-[#008E4B] dark:text-[#22C55E]'
                            : 'font-medium text-slate-700 dark:text-slate-300'
                        }
                      >
                        {isIncome ? `Received · ${cat?.name || 'Income'}` : cat?.name || 'Other'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{acc?.name || 'Account'}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{formatShortDate(tx.date)}</span>
                    </p>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onEdit(tx)}
                        aria-label={`Edit ${tx.purpose}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-blue-50 hover:text-[#1A73E8] dark:hover:bg-slate-800 dark:hover:text-blue-400"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tx)}
                        aria-label={`Delete ${tx.purpose}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
