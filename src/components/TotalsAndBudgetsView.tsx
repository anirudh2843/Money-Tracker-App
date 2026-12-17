import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Banknote, Building2, CreditCard, Plus, Smartphone, Trash2 } from 'lucide-react';
import type {
  AccountBalanceItem,
  BankAccount,
  Category,
  CategoryBreakdownItem,
  MonthlySummary,
  Transaction,
  YearlySummary,
} from '../types/finance';
import { formatINR, formatMonthLabel } from '../utils/financeMath';
import { TotalsExportSection } from './TotalsExportSection';

interface TotalsAndBudgetsViewProps {
  selectedMonth: string;
  summary: MonthlySummary;
  yearlySummary: YearlySummary;
  monthlyCategories: CategoryBreakdownItem[];
  categories: Category[];
  accounts: BankAccount[];
  allTransactions: Transaction[];
  accountBalances: AccountBalanceItem[];
  overallMonthlyBudget: number;
  currencySymbol: string;
  privacyMode: boolean;
  user: User | null;
  accessToken: string;
  onAuthExpired: () => void;
  onSignOut: () => void;
  onImportFromSheet: (
    importedTransactions: Transaction[],
    newCategories: Category[],
    newAccounts: BankAccount[],
    replaceExisting: boolean,
  ) => void;
  onUpdateOverallBudget: (limit: number) => void;
  onUpdateCategoryLimit: (categoryId: string, limit: number) => void;
  onCreateCategory: (cat: Omit<Category, 'id'>) => Category;
  onDeleteCategory: (categoryId: string) => void;
  onCreateAccount: (acc: Omit<BankAccount, 'id'>) => void;
  onClearAllEntries: () => void;
}

const SWATCHES = [
  '#10B981',
  '#F97316',
  '#2563EB',
  '#7C3AED',
  '#F43F5E',
  '#06B6D4',
  '#EC4899',
  '#EAB308',
];

function getAccountBadgeStyle(kind: BankAccount['kind']) {
  switch (kind) {
    case 'upi':
      return { Icon: Smartphone, bg: 'bg-emerald-500' };
    case 'cash':
      return { Icon: Banknote, bg: 'bg-orange-500' };
    case 'card':
      return { Icon: CreditCard, bg: 'bg-violet-600' };
    default:
      return { Icon: Building2, bg: 'bg-blue-600' };
  }
}

export function TotalsAndBudgetsView({
  selectedMonth,
  summary,
  yearlySummary,
  monthlyCategories,
  categories,
  accounts,
  allTransactions,
  accountBalances,
  overallMonthlyBudget,
  currencySymbol,
  privacyMode,
  user,
  accessToken,
  onAuthExpired,
  onSignOut,
  onImportFromSheet,
  onUpdateOverallBudget,
  onUpdateCategoryLimit,
  onCreateCategory,
  onDeleteCategory,
  onCreateAccount,
  onClearAllEntries,
}: TotalsAndBudgetsViewProps) {
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const [budgetDraft, setBudgetDraft] = useState(String(overallMonthlyBudget || ''));
  const [newCatName, setNewCatName] = useState('');
  const [newCatLimit, setNewCatLimit] = useState('');
  const [newCatColor, setNewCatColor] = useState(SWATCHES[0]);
  const [catError, setCatError] = useState('');

  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<BankAccount['kind']>('bank');
  const [accError, setAccError] = useState('');

  useEffect(() => {
    setBudgetDraft(overallMonthlyBudget > 0 ? String(overallMonthlyBudget) : '');
  }, [overallMonthlyBudget]);

  const fmt = (val: number) => formatINR(val, privacyMode, currencySymbol);

  const activeTotals = period === 'month' ? summary : yearlySummary;
  const activeBreakdown =
    period === 'month'
      ? monthlyCategories.filter((c) => c.total > 0)
      : yearlySummary.categoryBreakdown;

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateOverallBudget(Math.max(0, Number(budgetDraft) || 0));
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setCatError('Enter a category name.');
      return;
    }
    if (categories.some((c) => c.type === 'expense' && c.name.toLowerCase() === trimmed.toLowerCase())) {
      setCatError('That category already exists.');
      return;
    }
    onCreateCategory({
      name: trimmed,
      type: 'expense',
      color: newCatColor,
      monthlyLimit: Math.max(0, Number(newCatLimit) || 0),
      isCustom: true,
    });
    setNewCatName('');
    setNewCatLimit('');
    setCatError('');
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAccName.trim();
    if (!trimmed) {
      setAccError('Enter a bank or wallet name.');
      return;
    }
    onCreateAccount({
      name: trimmed,
      kind: newAccType,
      openingBalance: 0,
      color: '#2563EB',
    });
    setNewAccName('');
    setAccError('');
  };

  return (
    <div className="space-y-6">
      {/* 1. Month & Year Totals Section */}
      <section
        aria-label="Monthly and yearly spending totals"
        className="rounded-3xl border border-blue-100/90 bg-white/95 p-5 shadow-[0_4px_20px_-6px_rgba(37,99,235,0.1)] sm:p-6 dark:border-slate-800 dark:bg-[#131C31]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {period === 'month'
                ? `${formatMonthLabel(selectedMonth)} Totals`
                : `Year ${yearlySummary.year} Totals`}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              How much you spent, earned, and in which categories
            </p>
          </div>

          <div
            className="flex items-center gap-1 rounded-xl bg-blue-50/80 p-1 dark:bg-slate-800"
            role="group"
            aria-label="Select month or year totals"
          >
            <button
              type="button"
              onClick={() => setPeriod('month')}
              className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                period === 'month'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-950 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setPeriod('year')}
              className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                period === 'year'
                  ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-950 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              This Year ({yearlySummary.year})
            </button>
          </div>
        </div>

        {/* Horizontal Summary Figures */}
        <div className="mt-6 flex flex-wrap items-center gap-6 sm:gap-8 sm:divide-x sm:divide-blue-100 dark:sm:divide-slate-800">
          <div>
            <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
              Total Spent
            </span>
            <p
              data-testid="summary-total-spent"
              className="mt-0.5 font-mono text-3xl font-bold text-rose-600 dark:text-rose-400 tabular-nums"
            >
              {fmt(activeTotals.totalExpenses)}
            </p>
          </div>

          <div className="sm:pl-8">
            <span className="text-xs font-semibold text-[#008E4B] dark:text-[#22C55E]">
              Total Received
            </span>
            <p className="mt-0.5 font-mono text-3xl font-bold text-[#00A859] dark:text-[#22C55E] tabular-nums">
              {fmt(activeTotals.totalIncome)}
            </p>
          </div>

          <div className="sm:pl-8">
            <span className="text-xs font-semibold text-[#1A73E8] dark:text-blue-400">
              {activeTotals.netSavings >= 0 ? 'Net Saved' : 'Net Deficit'}
            </span>
            <p
              className={`mt-0.5 font-mono text-3xl font-bold tabular-nums ${
                activeTotals.netSavings >= 0
                  ? 'text-[#1A73E8] dark:text-blue-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {fmt(Math.abs(activeTotals.netSavings))}
            </p>
          </div>
        </div>

        {/* Category Totals Breakdown */}
        <div className="mt-8 border-t border-blue-50 pt-6 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Spent by Category ({period === 'month' ? 'Month' : yearlySummary.year})
          </h2>

          {activeBreakdown.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              No spending recorded for this period yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3.5">
              {activeBreakdown.map((item) => (
                <div key={item.category.id} className="space-y-1.5">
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
                      <span className="text-xs text-slate-400">
                        · {item.count} {item.count === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {fmt(item.total)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-blue-50 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, item.sharePercent)}%`,
                        backgroundColor: item.category.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2. Integrated Download (Monthly or Custom) + Google Sheets Export inside Totals */}
      <TotalsExportSection
        selectedMonth={selectedMonth}
        user={user}
        accessToken={accessToken}
        transactions={allTransactions}
        categories={categories}
        accounts={accounts}
        currencySymbol={currencySymbol}
        privacyMode={privacyMode}
        onAuthExpired={onAuthExpired}
        onSignOut={onSignOut}
        onImportFromSheet={onImportFromSheet}
      />

      {/* 3. Budget Limits, Custom Categories & Banks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-label="Monthly budget and custom categories"
          className="rounded-3xl border border-blue-100/90 bg-white/95 p-5 shadow-[0_4px_20px_-6px_rgba(37,99,235,0.1)] sm:p-6 dark:border-slate-800 dark:bg-[#131C31]"
        >
          <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
            Budget Limit & Categories
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Set a monthly limit or create custom categories
          </p>

          <form onSubmit={handleSaveBudget} className="mt-4 flex items-center gap-2">
            <label htmlFor="simple-budget-limit" className="sr-only">
              Monthly budget limit
            </label>
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-400">
                {currencySymbol}
              </span>
              <input
                id="simple-budget-limit"
                type="number"
                min="0"
                placeholder="Monthly limit (e.g. 5000)"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-blue-100 bg-blue-50/40 py-2 pl-8 pr-3 font-mono text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:focus:bg-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[#1A73E8] px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_12px_-3px_rgba(26,115,232,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#1565C0] active:translate-y-0 whitespace-nowrap"
            >
              Save Limit
            </button>
          </form>

          {/* Add Custom Category */}
          <form
            onSubmit={handleAddCategory}
            className="mt-6 space-y-2.5 border-t border-blue-50 pt-5 dark:border-slate-800/80"
          >
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Add Custom Category
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                aria-label="Custom category name"
                placeholder="e.g., Fruits, Gym, Coffee"
                value={newCatName}
                onChange={(e) => {
                  setNewCatName(e.target.value);
                  setCatError('');
                }}
                className="min-h-[42px] flex-1 rounded-xl border border-blue-100 bg-blue-50/40 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:focus:bg-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
              <input
                type="number"
                min="0"
                aria-label="Optional category monthly limit"
                placeholder="Limit (opt.)"
                value={newCatLimit}
                onChange={(e) => setNewCatLimit(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-blue-100 bg-blue-50/40 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:focus:bg-slate-950 sm:w-36 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {SWATCHES.map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    aria-label={`Color ${sw}`}
                    onClick={() => setNewCatColor(sw)}
                    className={`h-6 w-6 rounded-full border-2 transition-transform ${
                      newCatColor === sw
                        ? 'scale-110 border-slate-900 dark:border-white'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: sw }}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#00A859] px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_12px_-3px_rgba(0,168,89,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#00944E] active:translate-y-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Category</span>
              </button>
            </div>
            {catError && <p className="text-xs text-rose-600 dark:text-rose-400">{catError}</p>}
          </form>

          {/* Existing Categories & Per-Category Limits */}
          <div className="mt-5 divide-y divide-blue-50 dark:divide-slate-800/80">
            {categories
              .filter((c) => c.type === 'expense')
              .map((cat) => (
                <div key={cat.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-md"
                      style={{ backgroundColor: cat.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                      {cat.name}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      aria-label={`Limit for ${cat.name}`}
                      placeholder="No limit"
                      value={cat.monthlyLimit || ''}
                      onChange={(e) =>
                        onUpdateCategoryLimit(cat.id, Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-24 rounded-lg border border-blue-100 bg-blue-50/40 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:focus:bg-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                    />
                    {cat.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        aria-label={`Delete ${cat.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </section>

        {/* Banks / Wallets & Fresh Reset */}
        <section
          aria-label="Banks and wallets"
          className="flex flex-col justify-between rounded-3xl border border-blue-100/90 bg-white/95 p-5 shadow-[0_4px_20px_-6px_rgba(37,99,235,0.1)] sm:p-6 dark:border-slate-800 dark:bg-[#131C31]"
        >
          <div>
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              My Banks & Wallets
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Track where money is debited from
            </p>

            <div className="mt-4 divide-y divide-blue-50 dark:divide-slate-800/80">
              {accountBalances.map(({ account, currentBalance, monthExpense }) => {
                const { Icon, bg } = getAccountBadgeStyle(account.kind);
                return (
                  <div key={account.id} className="flex items-center justify-between py-3.5">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${bg}`}
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {account.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Spent this month:{' '}
                          <span className="font-mono tabular-nums">{fmt(monthExpense)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {fmt(currentBalance)}
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleAddAccount}
              className="mt-5 space-y-2.5 border-t border-blue-50 pt-5 dark:border-slate-800/80"
            >
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Add Bank or UPI Wallet
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  aria-label="Bank or wallet name"
                  placeholder="e.g., HDFC, SBI, Paytm"
                  value={newAccName}
                  onChange={(e) => {
                    setNewAccName(e.target.value);
                    setAccError('');
                  }}
                  className="min-h-[42px] flex-1 rounded-xl border border-blue-100 bg-blue-50/40 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:focus:bg-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                />
                <select
                  aria-label="Account type"
                  value={newAccType}
                  onChange={(e) => setNewAccType(e.target.value as BankAccount['kind'])}
                  className="min-h-[42px] rounded-xl border border-blue-100 bg-blue-50/40 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="bank">Bank</option>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                </select>
              </div>
              {accError && <p className="text-xs text-rose-600 dark:text-rose-400">{accError}</p>}
              <button
                type="submit"
                className="min-h-[42px] w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                Add Account
              </button>
            </form>
          </div>

          <div className="mt-8 border-t border-blue-50 pt-5 dark:border-slate-800/80">
            <button
              type="button"
              onClick={onClearAllEntries}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear All Entries (Start Fresh)</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
