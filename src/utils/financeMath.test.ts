import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAccountBalances,
  calculateCategoryBreakdown,
  calculateDailySeries,
  calculateMonthlySummary,
  calculateYearlySummary,
  filterTransactions,
  formatINR,
  formatShortDate,
  getBudgetStatus,
  validateTransactionInput,
} from './financeMath';
import type { BankAccount, Category, Transaction } from '../types/finance';

const sampleAccounts: BankAccount[] = [
  { id: 'acc-hdfc', name: 'HDFC Savings', kind: 'bank', openingBalance: 25000, color: '#0EA5E9' },
  { id: 'acc-cash', name: 'Cash Wallet', kind: 'cash', openingBalance: 2000, color: '#10B981' },
];

const sampleCategories: Category[] = [
  { id: 'cat-fruits', name: 'Fruits & Vegetables', type: 'expense', color: '#16A34A', monthlyLimit: 2500 },
  { id: 'cat-food', name: 'Dining & Coffee', type: 'expense', color: '#D97706', monthlyLimit: 3000 },
  { id: 'cat-salary', name: 'Salary', type: 'income', color: '#059669', monthlyLimit: 0 },
];

const sampleTransactions: Transaction[] = [
  {
    id: 'tx-1',
    type: 'income',
    amount: 50000,
    categoryId: 'cat-salary',
    accountId: 'acc-hdfc',
    date: '2026-12-01',
    purpose: 'Monthly salary credit',
    notes: 'December salary deposited',
    createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'tx-2',
    type: 'expense',
    amount: 100,
    categoryId: 'cat-fruits',
    accountId: 'acc-cash',
    date: '2026-12-10',
    purpose: 'Bought fresh apples and bananas',
    notes: 'Morning market vendor',
    createdAt: '2026-12-10T08:30:00.000Z',
  },
  {
    id: 'tx-3',
    type: 'expense',
    amount: 2100,
    categoryId: 'cat-fruits',
    accountId: 'acc-hdfc',
    date: '2026-12-15',
    purpose: 'Weekly organic fruits & vegetables',
    notes: 'UPI to local store',
    createdAt: '2026-12-15T17:00:00.000Z',
  },
  {
    id: 'tx-4',
    type: 'expense',
    amount: 3200,
    categoryId: 'cat-food',
    accountId: 'acc-hdfc',
    date: '2026-12-15',
    purpose: 'Team dinner',
    notes: 'Split bill at restaurant',
    createdAt: '2026-12-15T21:00:00.000Z',
  },
];

test('formatINR formats Indian Rupees and masks when privacy mode is enabled', () => {
  assert.equal(formatINR(125000), '₹1,25,000');
  assert.equal(formatINR(100), '₹100');
  assert.equal(formatINR(-450), '-₹450');
  assert.equal(formatINR(125000, true), '₹ •••••');
});

test('formatShortDate renders compact day-month dates', () => {
  assert.equal(formatShortDate('2026-12-17'), '17 Dec');
  assert.equal(formatShortDate('2026-01-05'), '5 Jan');
});

test('getBudgetStatus distinguishes nominal, approaching, exceeded, and unbudgeted', () => {
  assert.equal(getBudgetStatus(1000, 0), 'unbudgeted');
  assert.equal(getBudgetStatus(1500, 2500), 'nominal');
  assert.equal(getBudgetStatus(2000, 2500), 'approaching');
  assert.equal(getBudgetStatus(2600, 2500), 'exceeded');
});

test('calculateAccountBalances tracks opening balance + income - expenses per bank', () => {
  const balances = calculateAccountBalances(sampleTransactions, sampleAccounts, '2026-12');
  const hdfc = balances.find((b) => b.account.id === 'acc-hdfc');
  const cash = balances.find((b) => b.account.id === 'acc-cash');

  assert.equal(hdfc?.currentBalance, 25000 + 50000 - 2100 - 3200);
  assert.equal(hdfc?.monthIncome, 50000);
  assert.equal(hdfc?.monthExpense, 5300);

  assert.equal(cash?.currentBalance, 2000 - 100);
  assert.equal(cash?.monthExpense, 100);
});

test('calculateMonthlySummary computes totals, savings rate, and month-end projections', () => {
  const summary = calculateMonthlySummary(
    sampleTransactions,
    sampleAccounts,
    '2026-12',
    10000,
    '2026-12-15',
  );

  assert.equal(summary.totalIncome, 50000);
  assert.equal(summary.totalExpenses, 5400);
  assert.equal(summary.netSavings, 44600);
  assert.equal(summary.remainingBalance, 71600);
  assert.equal(summary.todaySpend, 5300);
  assert.equal(summary.daysElapsed, 15);
  assert.equal(summary.daysInMonth, 31);
  assert.equal(summary.dailyAverageSpend, 360);
  assert.equal(summary.projectedMonthEndSpend, 11160);
  assert.equal(summary.budgetStatus, 'nominal');
});

test('calculateCategoryBreakdown aggregates expenses and flags budget thresholds', () => {
  const breakdown = calculateCategoryBreakdown(sampleTransactions, sampleCategories, '2026-12');
  assert.equal(breakdown.length, 2);

  const dining = breakdown.find((c) => c.category.id === 'cat-food');
  const fruits = breakdown.find((c) => c.category.id === 'cat-fruits');

  assert.equal(dining?.total, 3200);
  assert.equal(dining?.status, 'exceeded');

  assert.equal(fruits?.total, 2200);
  assert.equal(fruits?.status, 'approaching');
});

test('calculateDailySeries builds all days of month with accurate totals', () => {
  const series = calculateDailySeries(sampleTransactions, '2026-12');
  assert.equal(series.length, 31);
  assert.equal(series[0].income, 50000);
  assert.equal(series[9].expense, 100);
  assert.equal(series[14].expense, 5300);
});

test('filterTransactions filters by search notes, category, bank, and type', () => {
  const bySearch = filterTransactions(
    sampleTransactions,
    { search: 'mangoes', type: 'all', categoryId: 'all', accountId: 'all', monthKey: '2026-12' },
    sampleCategories,
    sampleAccounts,
  );
  assert.equal(bySearch.length, 0);

  const byVendor = filterTransactions(
    sampleTransactions,
    { search: 'market vendor', type: 'all', categoryId: 'all', accountId: 'all', monthKey: '2026-12' },
    sampleCategories,
    sampleAccounts,
  );
  assert.equal(byVendor.length, 1);
  assert.equal(byVendor[0].id, 'tx-2');
});

test('validateTransactionInput rejects invalid or empty required fields', () => {
  const invalid = validateTransactionInput({
    amount: '0',
    categoryId: '',
    accountId: '',
    date: 'bad-date',
    purpose: '   ',
  });
  assert.ok(invalid.amount);
  assert.ok(invalid.categoryId);
  assert.ok(invalid.accountId);
  assert.ok(invalid.date);
  assert.ok(invalid.purpose);

  const valid = validateTransactionInput({
    amount: '100',
    categoryId: 'cat-fruits',
    accountId: 'acc-cash',
    date: '2026-12-17',
    purpose: 'Fresh oranges',
  });
  assert.deepEqual(valid, {});
});

test('calculateYearlySummary aggregates 12 months and category totals for a year', () => {
  const yearly = calculateYearlySummary(sampleTransactions, sampleCategories, '2026');
  assert.equal(yearly.year, '2026');
  assert.equal(yearly.totalIncome, 50000);
  assert.equal(yearly.totalExpenses, 5400);
  assert.equal(yearly.netSavings, 44600);
  assert.equal(yearly.monthlySeries.length, 12);
  assert.equal(yearly.monthlySeries[11].label, 'Dec');
  assert.equal(yearly.monthlySeries[11].expense, 5400);
  assert.equal(yearly.monthlySeries[11].income, 50000);
  assert.equal(yearly.categoryBreakdown.length, 2);
});
