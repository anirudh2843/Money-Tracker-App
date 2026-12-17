import type { BankAccount, Category, Transaction, TransactionType } from '../types/finance';

export const SHEET_HEADERS = [
  'ID',
  'Date',
  'Type',
  'Amount',
  'Category',
  'Account',
  'Purpose',
  'Notes',
  'Created At',
] as const;

const FALLBACK_COLORS = ['#10B981', '#F97316', '#2563EB', '#7C3AED', '#F43F5E', '#06B6D4'];

export function transactionsToSheetRows(
  transactions: Transaction[],
  categories: Category[],
  accounts: BankAccount[],
): (string | number)[][] {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));

  const sorted = [...transactions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });

  const rows: (string | number)[][] = [[...SHEET_HEADERS]];
  for (const tx of sorted) {
    rows.push([
      tx.id,
      tx.date,
      tx.type,
      tx.amount,
      catMap.get(tx.categoryId) || 'Other',
      accMap.get(tx.accountId) || 'Account',
      tx.purpose,
      tx.notes || '',
      tx.createdAt,
    ]);
  }
  return rows;
}

export interface ParsedSheetImport {
  transactions: Transaction[];
  newCategories: Category[];
  newAccounts: BankAccount[];
  skippedCount: number;
}

function normalizeDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // Support DD/MM/YYYY or DD-MM-YYYY
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function parseAmount(raw: string | number | undefined): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string') return NaN;
  const cleaned = raw.replace(/[₹$,\s]/g, '');
  return Number(cleaned);
}

export function parseSheetRowsToTransactions(
  values: (string | number)[][],
  existingCategories: Category[],
  existingAccounts: BankAccount[],
): ParsedSheetImport {
  if (!values || values.length === 0) {
    return { transactions: [], newCategories: [], newAccounts: [], skippedCount: 0 };
  }

  const firstRow = values[0].map((cell) => String(cell ?? '').trim().toLowerCase());
  const hasHeader =
    firstRow.includes('amount') ||
    firstRow.includes('date') ||
    firstRow.includes('purpose') ||
    firstRow.includes('category');

  const colIndex = {
    id: hasHeader ? firstRow.indexOf('id') : 0,
    date: hasHeader ? firstRow.indexOf('date') : 1,
    type: hasHeader ? firstRow.indexOf('type') : 2,
    amount: hasHeader ? firstRow.indexOf('amount') : 3,
    category: hasHeader ? firstRow.indexOf('category') : 4,
    account: hasHeader ? firstRow.indexOf('account') : 5,
    purpose: hasHeader ? firstRow.indexOf('purpose') : 6,
    notes: hasHeader ? firstRow.indexOf('notes') : 7,
    createdAt: hasHeader ? firstRow.indexOf('created at') : 8,
  };

  const dataRows = hasHeader ? values.slice(1) : values;

  const knownCategories = [...existingCategories];
  const knownAccounts = [...existingAccounts];
  const newCategories: Category[] = [];
  const newAccounts: BankAccount[] = [];
  const transactions: Transaction[] = [];
  let skippedCount = 0;

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;

    const getCell = (idx: number) => (idx >= 0 && idx < row.length ? String(row[idx] ?? '').trim() : '');

    const rawAmount = colIndex.amount >= 0 ? row[colIndex.amount] : undefined;
    const numericAmount = parseAmount(rawAmount);
    const dateStr = normalizeDate(getCell(colIndex.date)) || new Date().toISOString().slice(0, 10);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      skippedCount += 1;
      continue;
    }

    const rawType = getCell(colIndex.type).toLowerCase();
    const txType: TransactionType =
      rawType === 'income' || rawType === 'credit' || rawType === 'received' ? 'income' : 'expense';

    const catName = getCell(colIndex.category) || (txType === 'income' ? 'Pocket Money / Salary' : 'Other');
    let matchedCat = knownCategories.find(
      (c) => c.type === txType && c.name.toLowerCase() === catName.toLowerCase(),
    );
    if (!matchedCat) {
      matchedCat = {
        id: `cat-sheet-${Date.now()}-${knownCategories.length}`,
        name: catName,
        type: txType,
        color: FALLBACK_COLORS[knownCategories.length % FALLBACK_COLORS.length],
        monthlyLimit: 0,
        isCustom: true,
      };
      knownCategories.push(matchedCat);
      newCategories.push(matchedCat);
    }

    const accName = getCell(colIndex.account) || knownAccounts[0]?.name || 'UPI / GPay';
    let matchedAcc = knownAccounts.find((a) => a.name.toLowerCase() === accName.toLowerCase());
    if (!matchedAcc) {
      matchedAcc = {
        id: `acc-sheet-${Date.now()}-${knownAccounts.length}`,
        name: accName,
        kind: accName.toLowerCase().includes('upi') ? 'upi' : accName.toLowerCase().includes('cash') ? 'cash' : 'bank',
        openingBalance: 0,
        color: '#2563EB',
      };
      knownAccounts.push(matchedAcc);
      newAccounts.push(matchedAcc);
    }

    const purpose = getCell(colIndex.purpose) || catName;
    const notes = getCell(colIndex.notes);
    const id = getCell(colIndex.id) || `tx-sheet-${Date.now()}-${i}`;
    const createdAt = getCell(colIndex.createdAt) || new Date().toISOString();

    transactions.push({
      id,
      date: dateStr,
      type: txType,
      amount: Number(Math.abs(numericAmount).toFixed(2)),
      categoryId: matchedCat.id,
      accountId: matchedAcc.id,
      purpose,
      notes,
      createdAt,
    });
  }

  return { transactions, newCategories, newAccounts, skippedCount };
}
