import { createInitialFinanceState } from '../data/seedData';
import type { FinanceState, Transaction } from '../types/finance';

const STORAGE_KEY = 'rupeeflow_finance_state_v2';

export function loadFinanceState(): FinanceState {
  const fallback = createInitialFinanceState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<FinanceState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    return {
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : fallback.transactions,
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : fallback.categories,
      accounts:
        Array.isArray(parsed.accounts) && parsed.accounts.length > 0
          ? parsed.accounts
          : fallback.accounts,
      overallMonthlyBudget:
        typeof parsed.overallMonthlyBudget === 'number' && parsed.overallMonthlyBudget >= 0
          ? parsed.overallMonthlyBudget
          : fallback.overallMonthlyBudget,
      currencySymbol: typeof parsed.currencySymbol === 'string' ? parsed.currencySymbol : '₹',
      privacyMode: Boolean(parsed.privacyMode),
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return fallback;
  }
}

export function saveFinanceState(state: FinanceState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function exportTransactionsCSV(
  transactions: Transaction[],
  categoryNames: Map<string, string>,
  accountNames: Map<string, string>,
): string {
  const escapeCell = (value: string | number) => {
    const str = String(value ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = ['Date', 'Type', 'Amount (INR)', 'Category', 'Bank / Account', 'Why / Purpose', 'Notes'];
  const rows = transactions.map((tx) => [
    escapeCell(tx.date),
    escapeCell(tx.type),
    escapeCell(tx.amount),
    escapeCell(categoryNames.get(tx.categoryId) || 'Other'),
    escapeCell(accountNames.get(tx.accountId) || 'Account'),
    escapeCell(tx.purpose),
    escapeCell(tx.notes),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
