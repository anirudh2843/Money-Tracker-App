import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from '../data/seedData';
import type { Transaction } from '../types/finance';
import { parseSheetRowsToTransactions, SHEET_HEADERS, transactionsToSheetRows } from './sheetsMapper';

test('transactionsToSheetRows builds header row and sorted transaction rows with names', () => {
  const txs: Transaction[] = [
    {
      id: 'tx-1',
      type: 'expense',
      amount: 180,
      categoryId: 'cat-fruits',
      accountId: 'acc-upi',
      date: '2026-12-10',
      purpose: 'Mangoes',
      notes: 'Fresh stall',
      createdAt: '2026-12-10T10:00:00Z',
    },
    {
      id: 'tx-2',
      type: 'income',
      amount: 5000,
      categoryId: 'cat-income-main',
      accountId: 'acc-bank',
      date: '2026-12-15',
      purpose: 'Allowance',
      notes: '',
      createdAt: '2026-12-15T10:00:00Z',
    },
  ];

  const rows = transactionsToSheetRows(txs, DEFAULT_CATEGORIES, DEFAULT_ACCOUNTS);
  assert.deepEqual(rows[0], [...SHEET_HEADERS]);
  assert.equal(rows.length, 3);
  assert.equal(rows[1][0], 'tx-2'); // newest first
  assert.equal(rows[1][4], 'Pocket Money / Salary');
  assert.equal(rows[1][5], 'Bank Account');
  assert.equal(rows[2][4], 'Fruits & Veggies');
});

test('parseSheetRowsToTransactions imports rows and creates missing custom categories and accounts', () => {
  const values: (string | number)[][] = [
    [...SHEET_HEADERS],
    ['tx-a', '2026-12-17', 'expense', '₹1,250', 'Gym & Fitness', 'HDFC Bank', 'Monthly pass', 'Paid via UPI', ''],
    ['tx-b', '16/12/2026', 'income', 3000, 'Pocket Money / Salary', 'UPI / GPay', 'Home transfer', '', ''],
    ['tx-bad', '2026-12-17', 'expense', 'invalid', 'Food', 'Cash', 'Bad row', '', ''],
  ];

  const parsed = parseSheetRowsToTransactions(values, DEFAULT_CATEGORIES, DEFAULT_ACCOUNTS);
  assert.equal(parsed.transactions.length, 2);
  assert.equal(parsed.skippedCount, 1);
  assert.equal(parsed.transactions[0].amount, 1250);
  assert.equal(parsed.transactions[0].type, 'expense');
  assert.equal(parsed.transactions[1].date, '2026-12-16');
  assert.equal(parsed.transactions[1].type, 'income');
  assert.equal(parsed.newCategories.length, 1);
  assert.equal(parsed.newCategories[0].name, 'Gym & Fitness');
  assert.equal(parsed.newAccounts.length, 1);
  assert.equal(parsed.newAccounts[0].name, 'HDFC Bank');
});
