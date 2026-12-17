import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { BarChart3, Eye, EyeOff, List, Moon, PieChart, Sun } from 'lucide-react';
import { ExpensesView } from './components/ExpensesView';
import { FriendlyChartsView } from './components/FriendlyChartsView';
import { GoogleSignInGate } from './components/GoogleSignInGate';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TotalsAndBudgetsView } from './components/TotalsAndBudgetsView';
import { TransactionModal } from './components/TransactionModal';
import type { BankAccount, Category, FinanceState, Transaction, TransactionType } from './types/finance';
import {
  calculateAccountBalances,
  calculateCategoryBreakdown,
  calculateDailySeries,
  calculateMonthlySummary,
  calculateYearlySummary,
  filterTransactions,
} from './utils/financeMath';
import { clearAccessToken, googleSignIn, initAuth, logout } from './utils/googleAuth';
import { loadFinanceState, saveFinanceState } from './utils/storage';

type BottomTab = 'expenses' | 'charts' | 'summary';

function shiftMonthKey(monthKey: string, delta: -1 | 1): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function App() {
  const [state, setState] = useState<FinanceState>(() => loadFinanceState());
  const [activeTab, setActiveTab] = useState<BottomTab>('expenses');
  const [searchQuery, setSearchQuery] = useState('');

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => todayStr.slice(0, 7));

  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialType, setModalInitialType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    saveFinanceState(state);
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state]);

  const selectedYear = selectedMonth.slice(0, 4);

  const summary = useMemo(
    () =>
      calculateMonthlySummary(
        state.transactions,
        state.accounts,
        selectedMonth,
        state.overallMonthlyBudget,
        todayStr,
      ),
    [state.transactions, state.accounts, selectedMonth, state.overallMonthlyBudget, todayStr],
  );

  const yearlySummary = useMemo(
    () => calculateYearlySummary(state.transactions, state.categories, selectedYear),
    [state.transactions, state.categories, selectedYear],
  );

  const expenseBreakdown = useMemo(
    () => calculateCategoryBreakdown(state.transactions, state.categories, selectedMonth, 'expense'),
    [state.transactions, state.categories, selectedMonth],
  );

  const dailySeries = useMemo(
    () => calculateDailySeries(state.transactions, selectedMonth),
    [state.transactions, selectedMonth],
  );

  const accountBalances = useMemo(
    () => calculateAccountBalances(state.transactions, state.accounts, selectedMonth),
    [state.transactions, state.accounts, selectedMonth],
  );

  const accountBalanceMap = useMemo(
    () => new Map(accountBalances.map((item) => [item.account.id, item.currentBalance])),
    [accountBalances],
  );

  const monthlyTransactions = useMemo(
    () =>
      filterTransactions(
        state.transactions,
        {
          search: searchQuery,
          type: 'all',
          categoryId: 'all',
          accountId: 'all',
          monthKey: selectedMonth,
        },
        state.categories,
        state.accounts,
      ),
    [state.transactions, searchQuery, selectedMonth, state.categories, state.accounts],
  );

  const handleOpenAdd = (defaultType: TransactionType = 'expense') => {
    setEditingTx(null);
    setModalInitialType(defaultType);
    setModalOpen(true);
  };

  const handleSaveTransaction = (
    payload: Omit<Transaction, 'id' | 'createdAt'>,
    editingId?: string,
  ) => {
    setState((prev) => {
      if (editingId) {
        return {
          ...prev,
          transactions: prev.transactions.map((tx) =>
            tx.id === editingId ? { ...tx, ...payload } : tx,
          ),
        };
      }
      const nextTx: Transaction = {
        ...payload,
        id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        transactions: [nextTx, ...prev.transactions],
      };
    });
    const txMonth = payload.date.slice(0, 7);
    if (txMonth !== selectedMonth) {
      setSelectedMonth(txMonth);
    }
  };

  const handleDeleteTransaction = (tx: Transaction) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((item) => item.id !== tx.id),
    }));
  };

  const handleCreateCategory = (catInput: Omit<Category, 'id'>): Category => {
    const newCat: Category = {
      ...catInput,
      id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat],
    }));
    return newCat;
  };

  const handleDeleteCategory = (categoryId: string) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== categoryId),
    }));
  };

  const handleUpdateCategoryLimit = (categoryId: string, limit: number) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) =>
        c.id === categoryId ? { ...c, monthlyLimit: limit } : c,
      ),
    }));
  };

  const handleCreateAccount = (accInput: Omit<BankAccount, 'id'>): BankAccount => {
    const newAcc: BankAccount = {
      ...accInput,
      id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts, newAcc],
    }));
    return newAcc;
  };

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setToken(result.accessToken);
      setUser(result.user);
      setNeedsAuth(false);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleAuthExpired = () => {
    clearAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice('Your Google session expired. Please sign in again to continue syncing.');
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(null);
  };

  const handleImportFromSheet = (
    importedTransactions: Transaction[],
    newCategories: Category[],
    newAccounts: BankAccount[],
    replaceExisting: boolean,
  ) => {
    setState((prev) => {
      const mergedCategories = [...prev.categories, ...newCategories];
      const mergedAccounts = [...prev.accounts, ...newAccounts];
      if (replaceExisting) {
        return {
          ...prev,
          categories: mergedCategories,
          accounts: mergedAccounts,
          transactions: importedTransactions,
        };
      }
      const existingIds = new Set(prev.transactions.map((t) => t.id));
      const uniqueNew = importedTransactions.filter((t) => !existingIds.has(t.id));
      return {
        ...prev,
        categories: mergedCategories,
        accounts: mergedAccounts,
        transactions: [...uniqueNew, ...prev.transactions],
      };
    });
  };

  if (isCheckingAuth || needsAuth || !token) {
    return (
      <GoogleSignInGate
        isCheckingAuth={isCheckingAuth}
        isSigningIn={isLoggingIn}
        notice={authNotice}
        theme={state.theme}
        onToggleTheme={() =>
          setState((prev) => ({
            ...prev,
            theme: prev.theme === 'dark' ? 'light' : 'dark',
          }))
        }
        onSignIn={() => void handleGoogleLogin()}
      />
    );
  }

  const tabs: { id: BottomTab; label: string; icon: typeof List; accentClass: string; barClass: string }[] = [
    {
      id: 'expenses',
      label: 'Expenses',
      icon: List,
      accentClass: 'text-[#1A73E8] dark:text-blue-400',
      barClass: 'bg-[#1A73E8] dark:bg-blue-400',
    },
    {
      id: 'charts',
      label: 'Charts',
      icon: PieChart,
      accentClass: 'text-[#5F259F] dark:text-violet-400',
      barClass: 'bg-[#5F259F] dark:bg-violet-400',
    },
    {
      id: 'summary',
      label: 'Totals',
      icon: BarChart3,
      accentClass: 'text-[#00A859] dark:text-emerald-400',
      barClass: 'bg-[#00A859] dark:bg-emerald-400',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EBF4FF] via-[#F2F7FF] to-[#FFFDF2] pb-24 text-slate-900 dark:from-[#0B1120] dark:via-[#0B1120] dark:to-[#0F172A] dark:text-slate-100">
      {/* Compact Top App Bar (56px) */}
      <header className="sticky top-0 z-30 border-b border-blue-100/90 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1120]/90">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span
              className="grid h-7 w-7 grid-cols-2 gap-0.5 overflow-hidden rounded-lg bg-slate-900 p-1 shadow-xs dark:bg-slate-800"
              aria-hidden="true"
            >
              <span className="rounded-[2px] bg-[#1A73E8]" />
              <span className="rounded-[2px] bg-[#00A859]" />
              <span className="rounded-[2px] bg-[#5F259F]" />
              <span className="rounded-[2px] bg-[#F97316]" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              RupeeFlow
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, privacyMode: !prev.privacyMode }))}
              aria-label={state.privacyMode ? 'Show money amounts' : 'Hide money amounts'}
              title={state.privacyMode ? 'Show amounts' : 'Hide amounts'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-white text-slate-600 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 hover:text-slate-900 active:translate-y-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              {state.privacyMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  theme: prev.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              aria-label={state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={state.theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-white text-slate-600 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 hover:text-slate-900 active:translate-y-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              {state.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'expenses' && (
          <ExpensesView
            selectedMonth={selectedMonth}
            summary={summary}
            transactions={monthlyTransactions}
            categories={state.categories}
            accounts={state.accounts}
            searchQuery={searchQuery}
            privacyMode={state.privacyMode}
            currencySymbol={state.currencySymbol}
            onSearchChange={setSearchQuery}
            onShiftMonth={(delta) => setSelectedMonth((cur) => shiftMonthKey(cur, delta))}
            onOpenAdd={handleOpenAdd}
            onEdit={(tx) => {
              setEditingTx(tx);
              setModalOpen(true);
            }}
            onDelete={handleDeleteTransaction}
          />
        )}

        {activeTab === 'charts' && (
          <FriendlyChartsView
            selectedMonth={selectedMonth}
            summary={summary}
            yearlySummary={yearlySummary}
            expenseBreakdown={expenseBreakdown}
            dailySeries={dailySeries}
            privacyMode={state.privacyMode}
            currencySymbol={state.currencySymbol}
            onOpenAdd={() => handleOpenAdd('expense')}
          />
        )}

        {activeTab === 'summary' && (
          <TotalsAndBudgetsView
            selectedMonth={selectedMonth}
            summary={summary}
            yearlySummary={yearlySummary}
            monthlyCategories={expenseBreakdown}
            categories={state.categories}
            accounts={state.accounts}
            allTransactions={state.transactions}
            accountBalances={accountBalances}
            overallMonthlyBudget={state.overallMonthlyBudget}
            currencySymbol={state.currencySymbol}
            privacyMode={state.privacyMode}
            user={user}
            accessToken={token}
            onAuthExpired={handleAuthExpired}
            onSignOut={() => void handleSignOut()}
            onImportFromSheet={handleImportFromSheet}
            onUpdateOverallBudget={(limit) =>
              setState((prev) => ({ ...prev, overallMonthlyBudget: limit }))
            }
            onUpdateCategoryLimit={handleUpdateCategoryLimit}
            onCreateCategory={handleCreateCategory}
            onDeleteCategory={handleDeleteCategory}
            onCreateAccount={handleCreateAccount}
            onClearAllEntries={() =>
              setState((prev) => ({ ...prev, transactions: [] }))
            }
          />
        )}
      </main>

      {/* Fixed 3-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-blue-100/90 bg-white/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1120]/95"
      >
        <div className="mx-auto grid h-16 max-w-2xl grid-cols-3 items-center px-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 transition-all duration-150 active:scale-95 ${
                  active
                    ? tab.accentClass
                    : 'text-slate-400 hover:text-slate-800 dark:text-slate-500 dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <span
                    className={`absolute top-0 h-0.5 w-12 rounded-full ${tab.barClass}`}
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <TransactionModal
        isOpen={modalOpen}
        initialType={modalInitialType}
        editingTransaction={editingTx}
        categories={state.categories}
        accounts={state.accounts}
        accountBalances={accountBalanceMap}
        currencySymbol={state.currencySymbol}
        privacyMode={state.privacyMode}
        defaultDate={todayStr}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSaveTransaction={handleSaveTransaction}
        onCreateCategory={handleCreateCategory}
        onCreateAccount={handleCreateAccount}
      />
      <OfflineIndicator />
    </div>
  );
}
