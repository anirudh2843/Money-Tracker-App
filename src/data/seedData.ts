import type { BankAccount, Category, FinanceState } from '../types/finance';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-fruits', name: 'Fruits & Veggies', type: 'expense', color: '#10B981', monthlyLimit: 0 },
  { id: 'cat-food', name: 'Food & Snacks', type: 'expense', color: '#F97316', monthlyLimit: 0 },
  { id: 'cat-travel', name: 'Travel & Fuel', type: 'expense', color: '#2563EB', monthlyLimit: 0 },
  { id: 'cat-shopping', name: 'Shopping', type: 'expense', color: '#7C3AED', monthlyLimit: 0 },
  { id: 'cat-bills', name: 'Bills & Recharge', type: 'expense', color: '#F43F5E', monthlyLimit: 0 },
  { id: 'cat-college', name: 'College & Books', type: 'expense', color: '#06B6D4', monthlyLimit: 0 },
  { id: 'cat-income-main', name: 'Pocket Money / Salary', type: 'income', color: '#10B981', monthlyLimit: 0 },
  { id: 'cat-income-side', name: 'Freelance / Bonus', type: 'income', color: '#2563EB', monthlyLimit: 0 },
];

export const DEFAULT_ACCOUNTS: BankAccount[] = [
  { id: 'acc-upi', name: 'UPI / GPay', kind: 'upi', openingBalance: 0, color: '#10B981' },
  { id: 'acc-bank', name: 'Bank Account', kind: 'bank', openingBalance: 0, color: '#2563EB' },
  { id: 'acc-cash', name: 'Cash', kind: 'cash', openingBalance: 0, color: '#F97316' },
];

export function createInitialFinanceState(): FinanceState {
  return {
    transactions: [],
    categories: DEFAULT_CATEGORIES,
    accounts: DEFAULT_ACCOUNTS,
    overallMonthlyBudget: 0,
    currencySymbol: '₹',
    privacyMode: false,
    theme: 'light',
  };
}
