import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportFilename,
  exportTransactionsExcelCSV,
  filterTransactionsForExport,
  summarizeExportTransactions,
} from './exportHelpers';
import type { BankAccount, Category, Transaction } from '../types/finance';

const categories: Category[] = [
  { id: 'cat-fruits', name: 'Fruits & Veggies', type: 'expense', color: '#10B981', monthlyLimit: 0 },
  { id: 'cat-salary', name: 'Salary', type: 'income', color: '#00A859', monthlyLimit: 0 },
];

const accounts: BankAccount[] = [
  { id: 'acc-upi', name: 'UPI / GPay', kind: 'upi', openingBalance: 0, color: '#1A73E8' },
];

const transactions: Transaction[] = [
  {
    id: 'tx-nov',
    type: 'expense',
    amount: 400,
    categoryId: 'cat-fruits',
    accountId: 'acc-upi',
    date: '2026-11-28',
    purpose: 'November apples',
    notes: '',
    createdAt: '2026-11-28T10:00:00.000Z',
  },
  {
    id: 'tx-dec-1',
    type: 'income',
    amount: 10000,
    categoryId: 'cat-salary',
    accountId: 'acc-upi',
    date: '2026-12-01',
    purpose: 'December stipend',
    notes: 'Monthly credit',
    createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'tx-dec-17',
    type: 'expense',
    amount: 120,
    categoryId: 'cat-fruits',
    accountId: 'acc-upi',
    date: '2026-12-17',
    purpose: 'Fresh bananas',
    notes: 'Morning walk, "organic"',
    createdAt: '2026-12-17T08:00:00.000Z',
  },
];

test('filterTransactionsForExport supports monthly and custom date ranges', () => {
  const monthly = filterTransactionsForExport(transactions, {
    mode: 'monthly',
    monthKey: '2026-12',
    startDate: '',
    endDate: '',
  });
  assert.equal(monthly.length, 2);
  assert.equal(monthly[0].id, 'tx-dec-17');
  assert.equal(monthly[1].id, 'tx-dec-1');

  const custom = filterTransactionsForExport(transactions, {
    mode: 'custom',
    monthKey: '2026-12',
    startDate: '2026-11-25',
    endDate: '2026-12-05',
  });
  assert.equal(custom.length, 2);
  assert.equal(custom[0].id, 'tx-dec-1');
  assert.equal(custom[1].id, 'tx-nov');
});

test('summarizeExportTransactions computes spent, received, and net saved totals', () => {
  const stats = summarizeExportTransactions(transactions.slice(1));
  assert.equal(stats.count, 2);
  assert.equal(stats.totalIncome, 10000);
  assert.equal(stats.totalSpent, 120);
  assert.equal(stats.netSaved, 9880);
});

test('buildExportFilename builds predictable xlsx and csv filenames for monthly and custom filters', () => {
  assert.equal(
    buildExportFilename({
      mode: 'monthly',
      monthKey: '2026-12',
      startDate: '',
      endDate: '',
    }),
    'rupeeflow-2026-12.xlsx',
  );
  assert.equal(
    buildExportFilename(
      {
        mode: 'custom',
        monthKey: '2026-12',
        startDate: '2026-12-01',
        endDate: '2026-12-17',
      },
      'csv',
    ),
    'rupeeflow-2026-12-01-to-2026-12-17.csv',
  );
});

test('exportTransactionsExcelCSV includes UTF-8 BOM, summary row, and properly escaped cells', () => {
  const decTx = filterTransactionsForExport(transactions, {
    mode: 'monthly',
    monthKey: '2026-12',
    startDate: '',
    endDate: '',
  });
  const csv = exportTransactionsExcelCSV(decTx, categories, accounts, 'December 2026');
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('RupeeFlow Report,December 2026'));
  assert.ok(csv.includes('Total Spent (INR),120,Total Received (INR),10000,Net Saved (INR),9880'));
  assert.ok(csv.includes('"Morning walk, ""organic"""'));
  assert.ok(csv.includes('2026-12-17,Expense,120,Fruits & Veggies,UPI / GPay,Fresh bananas'));
});
