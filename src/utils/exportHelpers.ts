import type { BankAccount, Category, Transaction } from '../types/finance';

export type ExportRangeMode = 'monthly' | 'custom';

export interface ExportRangeFilter {
  mode: ExportRangeMode;
  monthKey: string;
  startDate: string;
  endDate: string;
}

export interface ExportSummaryStats {
  count: number;
  totalSpent: number;
  totalIncome: number;
  netSaved: number;
}

export function filterTransactionsForExport(
  transactions: Transaction[],
  range: ExportRangeFilter,
): Transaction[] {
  return transactions
    .filter((tx) => {
      if (range.mode === 'monthly') {
        return tx.date.slice(0, 7) === range.monthKey;
      }
      if (range.startDate && tx.date < range.startDate) {
        return false;
      }
      if (range.endDate && tx.date > range.endDate) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export function summarizeExportTransactions(transactions: Transaction[]): ExportSummaryStats {
  let totalSpent = 0;
  let totalIncome = 0;

  for (const tx of transactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else {
      totalSpent += tx.amount;
    }
  }

  return {
    count: transactions.length,
    totalSpent: Number(totalSpent.toFixed(2)),
    totalIncome: Number(totalIncome.toFixed(2)),
    netSaved: Number((totalIncome - totalSpent).toFixed(2)),
  };
}

export function buildExportFilename(
  range: ExportRangeFilter,
  extension: 'xlsx' | 'csv' = 'xlsx',
): string {
  if (range.mode === 'monthly') {
    const safeMonth = range.monthKey.replace(/[^0-9-]/g, '') || 'month';
    return `rupeeflow-${safeMonth}.${extension}`;
  }
  const from = (range.startDate || 'start').replace(/[^0-9-]/g, '');
  const to = (range.endDate || 'end').replace(/[^0-9-]/g, '');
  return `rupeeflow-${from}-to-${to}.${extension}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsExcelCSV(
  transactions: Transaction[],
  categories: Category[],
  accounts: BankAccount[],
  periodLabel: string,
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const stats = summarizeExportTransactions(transactions);

  const lines: string[] = [
    ['RupeeFlow Report', periodLabel].map(escapeCsvCell).join(','),
    ['Total Spent (INR)', stats.totalSpent, 'Total Received (INR)', stats.totalIncome, 'Net Saved (INR)', stats.netSaved]
      .map(escapeCsvCell)
      .join(','),
    '',
    ['Date', 'Type', 'Amount (INR)', 'Category', 'Bank / Account', 'Description', 'Notes']
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const tx of transactions) {
    lines.push(
      [
        tx.date,
        tx.type === 'income' ? 'Received' : 'Expense',
        tx.amount,
        catMap.get(tx.categoryId) || 'Other',
        accMap.get(tx.accountId) || 'Account',
        tx.purpose,
        tx.notes || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}
