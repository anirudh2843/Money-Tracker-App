export type TransactionType = 'expense' | 'income';

export type BudgetStatus = 'nominal' | 'approaching' | 'exceeded' | 'unbudgeted';

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  monthlyLimit: number; // 0 means no limit set
  isCustom?: boolean;
}

export interface BankAccount {
  id: string;
  name: string;
  kind: 'bank' | 'upi' | 'card' | 'cash';
  openingBalance: number;
  lastFour?: string;
  color: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  accountId: string;
  date: string; // YYYY-MM-DD
  purpose: string; // Short "Why I spent/received this"
  notes: string; // Detailed notes for future reference
  createdAt: string;
}

export interface FinanceState {
  transactions: Transaction[];
  categories: Category[];
  accounts: BankAccount[];
  overallMonthlyBudget: number;
  currencySymbol: string;
  privacyMode: boolean;
  theme: 'light' | 'dark';
}

export interface FilterState {
  search: string;
  type: 'all' | TransactionType;
  categoryId: string;
  accountId: string;
  monthKey: string; // YYYY-MM or 'all'
}

export interface MonthlySummary {
  monthKey: string;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate: number; // 0-100
  remainingBalance: number; // across all accounts
  overallBudgetLimit: number;
  budgetRemaining: number;
  budgetUtilization: number; // percentage
  budgetStatus: BudgetStatus;
  dailyAverageSpend: number;
  daysElapsed: number;
  daysInMonth: number;
  daysRemaining: number;
  projectedMonthEndSpend: number;
  projectedMonthEndSavings: number;
  todaySpend: number;
  transactionCount: number;
}

export interface CategoryBreakdownItem {
  category: Category;
  total: number;
  count: number;
  sharePercent: number;
  budgetLimit: number;
  budgetPercent: number;
  status: BudgetStatus;
}

export interface DailySeriesPoint {
  day: number;
  date: string;
  expense: number;
  income: number;
}

export interface AccountBalanceItem {
  account: BankAccount;
  currentBalance: number;
  monthIncome: number;
  monthExpense: number;
}

export interface YearlyMonthPoint {
  monthIndex: number;
  label: string;
  monthKey: string;
  expense: number;
  income: number;
}

export interface YearlySummary {
  year: string;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate: number;
  transactionCount: number;
  monthlySeries: YearlyMonthPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
}

