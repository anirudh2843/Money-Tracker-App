import test from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import { buildStyledExcelWorkbook } from './excelWorkbook';
import type { BankAccount, Category, Transaction } from '../types/finance';

const categories: Category[] = [
  { id: 'cat-fruits', name: 'Fruits & Veggies', type: 'expense', color: '#10B981', monthlyLimit: 0 },
  { id: 'cat-salary', name: 'Pocket Money / Salary', type: 'income', color: '#00A859', monthlyLimit: 0 },
];

const accounts: BankAccount[] = [
  { id: 'acc-upi', name: 'UPI / GPay', kind: 'upi', openingBalance: 0, color: '#1A73E8' },
];

const transactions: Transaction[] = [
  {
    id: 'tx-1',
    type: 'expense',
    amount: 100120,
    categoryId: 'cat-fruits',
    accountId: 'acc-upi',
    date: '2026-12-17',
    purpose: 'Ccw & Groceries',
    notes: 'Monthly stock "organic" <test>',
    createdAt: '2026-12-17T08:00:00.000Z',
  },
  {
    id: 'tx-2',
    type: 'income',
    amount: 1000000,
    categoryId: 'cat-salary',
    accountId: 'acc-upi',
    date: '2026-12-17',
    purpose: 'Hbb Salary',
    notes: '',
    createdAt: '2026-12-17T09:00:00.000Z',
  },
];

test('buildStyledExcelWorkbook creates valid two-sheet .xlsx ZIP with styles, widths, and escaped content', () => {
  const bytes = buildStyledExcelWorkbook(transactions, categories, accounts, 'December 2026', '₹');
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.length > 500);

  const files = unzipSync(bytes);
  assert.ok(files['[Content_Types].xml']);
  assert.ok(files['xl/workbook.xml']);
  assert.ok(files['xl/styles.xml']);
  assert.ok(files['xl/worksheets/sheet1.xml']);
  assert.ok(files['xl/worksheets/sheet2.xml']);

  const workbookXml = strFromU8(files['xl/workbook.xml']);
  assert.ok(workbookXml.includes('Expenses Report'));
  assert.ok(workbookXml.includes('Category Summary'));

  const stylesXml = strFromU8(files['xl/styles.xml']);
  assert.ok(stylesXml.includes('fills count="10"') || stylesXml.includes('FF1A73E8'));
  assert.ok(stylesXml.includes('numFmtId="164"'));

  const sheet1 = strFromU8(files['xl/worksheets/sheet1.xml']);
  assert.ok(sheet1.includes('RupeeFlow Report — December 2026'));
  assert.ok(sheet1.includes('TOTAL SPENT'));
  assert.ok(sheet1.includes('TOTAL RECEIVED'));
  assert.ok(sheet1.includes('NET SAVED'));
  assert.ok(sheet1.includes('<mergeCells count="8">'));
  assert.ok(sheet1.includes('Ccw &amp; Groceries'));
  assert.ok(sheet1.includes('Monthly stock &quot;organic&quot; &lt;test&gt;'));
  assert.ok(sheet1.includes('<col min="4" max="4" width="24" customWidth="1"/>'));

  const sheet2 = strFromU8(files['xl/worksheets/sheet2.xml']);
  assert.ok(sheet2.includes('Category Spending Summary — December 2026'));
  assert.ok(sheet2.includes('Fruits &amp; Veggies'));
  assert.ok(sheet2.includes('<v>100120</v>'));
});
