import type {
  AccountBalanceItem,
  BankAccount,
  BudgetStatus,
  Category,
  CategoryBreakdownItem,
  DailySeriesPoint,
  FilterState,
  MonthlySummary,
  Transaction,
  TransactionType,
  YearlyMonthPoint,
  YearlySummary,
} from '../types/finance';

export type { YearlyMonthPoint, YearlySummary };

export function formatINR(amount: number, hidden = false, currencySymbol = '₹'): string {
  if (hidden) {
    return `${currencySymbol} •••••`;
  }
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: abs % 1 === 0 ? 0 : 2,
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
  }).format(abs);
  return amount < 0 ? `-${currencySymbol}${formatted}` : `${currencySymbol}${formatted}`;
}

export function getMonthKeyFromDate(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getDaysInMonth(monthKey: string): number {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return 30;
  return new Date(year, month, 0).getDate();
}

export function getBudgetStatus(spent: number, limit: number): BudgetStatus {
  if (limit <= 0) return 'unbudgeted';
  const ratio = spent / limit;
  if (ratio > 1) return 'exceeded';
  if (ratio >= 0.8) return 'approaching';
  return 'nominal';
}

export function calculateAccountBalances(
  transactions: Transaction[],
  accounts: BankAccount[],
  monthKey?: string,
): AccountBalanceItem[] {
  return accounts.map((account) => {
    let balance = account.openingBalance;
    let monthIncome = 0;
    let monthExpense = 0;

    for (const tx of transactions) {
      if (tx.accountId !== account.id) continue;
      if (tx.type === 'income') {
        balance += tx.amount;
      } else {
        balance -= tx.amount;
      }
      if (!monthKey || getMonthKeyFromDate(tx.date) === monthKey) {
        if (tx.type === 'income') {
          monthIncome += tx.amount;
        } else {
          monthExpense += tx.amount;
        }
      }
    }

    return {
      account,
      currentBalance: Number(balance.toFixed(2)),
      monthIncome: Number(monthIncome.toFixed(2)),
      monthExpense: Number(monthExpense.toFixed(2)),
    };
  });
}

export function calculateMonthlySummary(
  transactions: Transaction[],
  accounts: BankAccount[],
  monthKey: string,
  overallBudgetLimit: number,
  referenceDateStr?: string,
): MonthlySummary {
  const refDate = referenceDateStr || new Date().toISOString().slice(0, 10);
  const refMonthKey = getMonthKeyFromDate(refDate);
  const daysInMonth = getDaysInMonth(monthKey);

  let daysElapsed = daysInMonth;
  if (monthKey === refMonthKey) {
    daysElapsed = Math.max(1, Math.min(daysInMonth, Number(refDate.slice(8, 10)) || 1));
  } else if (monthKey > refMonthKey) {
    daysElapsed = 1;
  }
  const daysRemaining = Math.max(0, daysInMonth - daysElapsed);

  const monthTransactions = transactions.filter((tx) => getMonthKeyFromDate(tx.date) === monthKey);

  let totalIncome = 0;
  let totalExpenses = 0;
  let todaySpend = 0;

  for (const tx of monthTransactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else {
      totalExpenses += tx.amount;
      if (tx.date === refDate) {
        todaySpend += tx.amount;
      }
    }
  }

  const netSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? Math.max(-100, Math.min(100, (netSavings / totalIncome) * 100)) : 0;

  const accountBalances = calculateAccountBalances(transactions, accounts, monthKey);
  const remainingBalance = accountBalances.reduce((acc, item) => acc + item.currentBalance, 0);

  const dailyAverageSpend = daysElapsed > 0 ? totalExpenses / daysElapsed : 0;
  const projectedMonthEndSpend =
    monthKey === refMonthKey ? dailyAverageSpend * daysInMonth : totalExpenses;
  const projectedMonthEndSavings = totalIncome - projectedMonthEndSpend;

  const budgetRemaining = overallBudgetLimit > 0 ? overallBudgetLimit - totalExpenses : 0;
  const budgetUtilization = overallBudgetLimit > 0 ? (totalExpenses / overallBudgetLimit) * 100 : 0;
  const budgetStatus = getBudgetStatus(totalExpenses, overallBudgetLimit);

  return {
    monthKey,
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netSavings: Number(netSavings.toFixed(2)),
    savingsRate: Number(savingsRate.toFixed(1)),
    remainingBalance: Number(remainingBalance.toFixed(2)),
    overallBudgetLimit,
    budgetRemaining: Number(budgetRemaining.toFixed(2)),
    budgetUtilization: Number(budgetUtilization.toFixed(1)),
    budgetStatus,
    dailyAverageSpend: Number(dailyAverageSpend.toFixed(2)),
    daysElapsed,
    daysInMonth,
    daysRemaining,
    projectedMonthEndSpend: Number(projectedMonthEndSpend.toFixed(2)),
    projectedMonthEndSavings: Number(projectedMonthEndSavings.toFixed(2)),
    todaySpend: Number(todaySpend.toFixed(2)),
    transactionCount: monthTransactions.length,
  };
}

export function calculateCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKey: string,
  type: TransactionType = 'expense',
): CategoryBreakdownItem[] {
  const categoryMap = new Map<string, Category>(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { total: number; count: number }>();

  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    if (monthKey !== 'all' && getMonthKeyFromDate(tx.date) !== monthKey) continue;
    grandTotal += tx.amount;
    const prev = totals.get(tx.categoryId) || { total: 0, count: 0 };
    totals.set(tx.categoryId, {
      total: prev.total + tx.amount,
      count: prev.count + 1,
    });
  }

  const items: CategoryBreakdownItem[] = [];

  for (const cat of categories) {
    if (cat.type !== type) continue;
    const stat = totals.get(cat.id) || { total: 0, count: 0 };
    const total = Number(stat.total.toFixed(2));
    const sharePercent = grandTotal > 0 ? Number(((total / grandTotal) * 100).toFixed(1)) : 0;
    const budgetPercent =
      cat.monthlyLimit > 0 ? Number(((total / cat.monthlyLimit) * 100).toFixed(1)) : 0;
    const status = getBudgetStatus(total, cat.monthlyLimit);

    if (total > 0 || cat.monthlyLimit > 0) {
      items.push({
        category: cat,
        total,
        count: stat.count,
        sharePercent,
        budgetLimit: cat.monthlyLimit,
        budgetPercent,
        status,
      });
    }
  }

  // Handle orphaned categories if any
  for (const [catId, stat] of totals.entries()) {
    if (!categoryMap.has(catId)) {
      items.push({
        category: {
          id: catId,
          name: 'Other',
          type,
          color: '#64748B',
          monthlyLimit: 0,
        },
        total: Number(stat.total.toFixed(2)),
        count: stat.count,
        sharePercent: grandTotal > 0 ? Number(((stat.total / grandTotal) * 100).toFixed(1)) : 0,
        budgetLimit: 0,
        budgetPercent: 0,
        status: 'unbudgeted',
      });
    }
  }

  return items.sort((a, b) => b.total - a.total);
}

export function calculateDailySeries(
  transactions: Transaction[],
  monthKey: string,
): DailySeriesPoint[] {
  const daysInMonth = getDaysInMonth(monthKey);
  const points: DailySeriesPoint[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dayPadded = String(day).padStart(2, '0');
    points.push({
      day,
      date: `${monthKey}-${dayPadded}`,
      expense: 0,
      income: 0,
    });
  }

  for (const tx of transactions) {
    if (getMonthKeyFromDate(tx.date) !== monthKey) continue;
    const dayNum = Number(tx.date.slice(8, 10));
    if (dayNum >= 1 && dayNum <= daysInMonth) {
      const point = points[dayNum - 1];
      if (tx.type === 'expense') {
        point.expense = Number((point.expense + tx.amount).toFixed(2));
      } else {
        point.income = Number((point.income + tx.amount).toFixed(2));
      }
    }
  }

  return points;
}

export function filterTransactions(
  transactions: Transaction[],
  filters: FilterState,
  categories: Category[],
  accounts: BankAccount[],
): Transaction[] {
  const catNames = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));
  const accNames = new Map(accounts.map((a) => [a.id, a.name.toLowerCase()]));
  const q = filters.search.trim().toLowerCase();

  return transactions
    .filter((tx) => {
      if (filters.type !== 'all' && tx.type !== filters.type) return false;
      if (filters.categoryId !== 'all' && tx.categoryId !== filters.categoryId) return false;
      if (filters.accountId !== 'all' && tx.accountId !== filters.accountId) return false;
      if (filters.monthKey !== 'all' && getMonthKeyFromDate(tx.date) !== filters.monthKey) {
        return false;
      }
      if (q) {
        const catName = catNames.get(tx.categoryId) || '';
        const accName = accNames.get(tx.accountId) || '';
        const haystack = `${tx.purpose} ${tx.notes} ${catName} ${accName} ${tx.amount}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export interface TransactionValidationInput {
  amount: string | number;
  categoryId: string;
  accountId: string;
  date: string;
  purpose: string;
}

export interface TransactionValidationErrors {
  amount?: string;
  categoryId?: string;
  accountId?: string;
  date?: string;
  purpose?: string;
}

export function validateTransactionInput(
  input: TransactionValidationInput,
): TransactionValidationErrors {
  const errors: TransactionValidationErrors = {};
  const numericAmount = typeof input.amount === 'number' ? input.amount : Number(input.amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    errors.amount = 'Enter a valid amount greater than 0.';
  } else if (numericAmount > 100_000_000) {
    errors.amount = 'Amount is too large.';
  }

  if (!input.categoryId.trim()) {
    errors.categoryId = 'Select or create a category.';
  }

  if (!input.accountId.trim()) {
    errors.accountId = 'Select the bank account or payment method.';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.date = 'Choose a valid date.';
  }

  if (!input.purpose.trim()) {
    errors.purpose = 'Add a brief reason for why this money was spent or received.';
  } else if (input.purpose.trim().length > 120) {
    errors.purpose = 'Keep the summary under 120 characters.';
  }

  return errors;
}

export function getAvailableMonths(transactions: Transaction[], fallbackMonth: string): string[] {
  const set = new Set<string>([fallbackMonth]);
  for (const tx of transactions) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(tx.date)) {
      set.add(getMonthKeyFromDate(tx.date));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthKey;
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;
  const [, yearStr, monthStr, dayStr] = match;
  return new Date(Number(yearStr), Number(monthStr) - 1, Number(dayStr)).toLocaleDateString(
    'en-IN',
    {
      day: 'numeric',
      month: 'short',
    },
  );
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function calculateYearlySummary(
  transactions: Transaction[],
  categories: Category[],
  year: string,
): YearlySummary {
  const monthlySeries: YearlyMonthPoint[] = SHORT_MONTHS.map((label, idx) => ({
    monthIndex: idx + 1,
    label,
    monthKey: `${year}-${String(idx + 1).padStart(2, '0')}`,
    expense: 0,
    income: 0,
  }));

  let totalIncome = 0;
  let totalExpenses = 0;
  let transactionCount = 0;

  const yearTransactions = transactions.filter((tx) => tx.date.startsWith(`${year}-`));

  for (const tx of yearTransactions) {
    transactionCount += 1;
    const monthNum = Number(tx.date.slice(5, 7));
    const bucket = monthlySeries[monthNum - 1];
    if (tx.type === 'income') {
      totalIncome += tx.amount;
      if (bucket) bucket.income = Number((bucket.income + tx.amount).toFixed(2));
    } else {
      totalExpenses += tx.amount;
      if (bucket) bucket.expense = Number((bucket.expense + tx.amount).toFixed(2));
    }
  }

  const netSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? Math.max(-100, Math.min(100, (netSavings / totalIncome) * 100)) : 0;

  // Build category breakdown across the full year
  const totals = new Map<string, { total: number; count: number }>();
  for (const tx of yearTransactions) {
    if (tx.type !== 'expense') continue;
    const prev = totals.get(tx.categoryId) || { total: 0, count: 0 };
    totals.set(tx.categoryId, { total: prev.total + tx.amount, count: prev.count + 1 });
  }

  const categoryBreakdown: CategoryBreakdownItem[] = [];
  for (const cat of categories) {
    if (cat.type !== 'expense') continue;
    const stat = totals.get(cat.id);
    if (!stat || stat.total <= 0) continue;
    const total = Number(stat.total.toFixed(2));
    const sharePercent = totalExpenses > 0 ? Number(((total / totalExpenses) * 100).toFixed(1)) : 0;
    categoryBreakdown.push({
      category: cat,
      total,
      count: stat.count,
      sharePercent,
      budgetLimit: cat.monthlyLimit * 12,
      budgetPercent: cat.monthlyLimit > 0 ? Number(((total / (cat.monthlyLimit * 12)) * 100).toFixed(1)) : 0,
      status: getBudgetStatus(total, cat.monthlyLimit * 12),
    });
  }

  categoryBreakdown.sort((a, b) => b.total - a.total);

  return {
    year,
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netSavings: Number(netSavings.toFixed(2)),
    savingsRate: Number(savingsRate.toFixed(1)),
    transactionCount,
    monthlySeries,
    categoryBreakdown,
  };
}

