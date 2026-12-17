import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { BankAccount, Category, Transaction, TransactionType } from '../types/finance';
import { formatINR, validateTransactionInput } from '../utils/financeMath';

interface TransactionModalProps {
  isOpen: boolean;
  initialType?: TransactionType;
  editingTransaction: Transaction | null;
  categories: Category[];
  accounts: BankAccount[];
  accountBalances: Map<string, number>;
  currencySymbol: string;
  privacyMode: boolean;
  defaultDate: string;
  onClose: () => void;
  onSaveTransaction: (
    data: Omit<Transaction, 'id' | 'createdAt'>,
    editingId?: string,
  ) => void;
  onCreateCategory: (cat: Omit<Category, 'id'>) => Category;
  onCreateAccount: (acc: Omit<BankAccount, 'id'>) => BankAccount;
}

const COLOR_SWATCHES = [
  '#10B981',
  '#F97316',
  '#2563EB',
  '#7C3AED',
  '#F43F5E',
  '#06B6D4',
  '#EC4899',
  '#EAB308',
];

const INPUT_CLASS =
  'mt-1.5 min-h-[44px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900 dark:[color-scheme:dark]';

export function TransactionModal({
  isOpen,
  initialType = 'expense',
  editingTransaction,
  categories,
  accounts,
  accountBalances,
  currencySymbol,
  privacyMode,
  defaultDate,
  onClose,
  onSaveTransaction,
  onCreateCategory,
  onCreateAccount,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(COLOR_SWATCHES[0]);
  const [newCatError, setNewCatError] = useState('');

  const [showNewAcc, setShowNewAcc] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccKind, setNewAccKind] = useState<BankAccount['kind']>('upi');
  const [newAccError, setNewAccError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(String(editingTransaction.amount));
      setCategoryId(editingTransaction.categoryId);
      setAccountId(editingTransaction.accountId);
      setDate(editingTransaction.date);
      setPurpose(editingTransaction.purpose);
      setNotes(editingTransaction.notes);
    } else {
      const startCat = categories.find((c) => c.type === initialType)?.id || '';
      setType(initialType);
      setAmount('');
      setCategoryId(startCat);
      setAccountId(accounts[0]?.id || '');
      setDate(defaultDate);
      setPurpose('');
      setNotes('');
    }
    setErrors({});
    setShowNewCat(false);
    setNewCatName('');
    setNewCatError('');
    setShowNewAcc(false);
    setNewAccName('');
    setNewAccKind('upi');
    setNewAccError('');
    // Only reset form when modal opens or target transaction changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingTransaction?.id, initialType, defaultDate]);

  if (!isOpen) return null;

  const filteredCategories = categories.filter((c) => c.type === type);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id || '');
    }
    setShowNewCat(false);
  };

  const handleQuickAmount = (delta: number) => {
    const current = Number(amount) || 0;
    setAmount(String(current + delta));
    setErrors((prev) => ({ ...prev, amount: '' }));
  };

  const handleAddCustomCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setNewCatError('Enter a category name (e.g., Fruits, Coffee).');
      return;
    }
    if (
      categories.some(
        (c) => c.type === type && c.name.toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      setNewCatError('That category already exists.');
      return;
    }
    const created = onCreateCategory({
      name: trimmed,
      type,
      color: newCatColor,
      monthlyLimit: 0,
      isCustom: true,
    });
    setCategoryId(created.id);
    setShowNewCat(false);
    setNewCatName('');
    setNewCatError('');
    setErrors((prev) => ({ ...prev, categoryId: '' }));
  };

  const handleAddCustomAccount = () => {
    const trimmed = newAccName.trim();
    if (!trimmed) {
      setNewAccError('Enter a payment app, bank, or wallet name.');
      return;
    }
    if (accounts.some((a) => a.name.toLowerCase() === trimmed.toLowerCase())) {
      setNewAccError('That payment option already exists.');
      return;
    }
    const created = onCreateAccount({
      name: trimmed,
      kind: newAccKind,
      openingBalance: 0,
      color: newAccKind === 'upi' ? '#00A859' : '#1A73E8',
    });
    setAccountId(created.id);
    setShowNewAcc(false);
    setNewAccName('');
    setNewAccError('');
    setErrors((prev) => ({ ...prev, accountId: '' }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateTransactionInput({
      amount,
      categoryId,
      accountId,
      date,
      purpose,
    });
    if (Object.keys(validation).length > 0) {
      setErrors(validation as Record<string, string>);
      return;
    }
    onSaveTransaction(
      {
        type,
        amount: Number(Number(amount).toFixed(2)),
        categoryId,
        accountId,
        date,
        purpose: purpose.trim(),
        notes: notes.trim(),
      },
      editingTransaction?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-blue-100 bg-white p-6 shadow-xl sm:rounded-3xl dark:border-slate-800 dark:bg-[#131C31]">
        <div className="flex items-center justify-between pb-3">
          <h2
            id="tx-modal-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {editingTransaction ? 'Edit Entry' : 'Add New Entry'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction dialog"
            className="flex h-10 w-10 items-center justify-center rounded-2xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-2 space-y-4" noValidate>
          <div
            className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800"
            role="group"
            aria-label="Transaction type"
          >
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`min-h-[42px] rounded-xl py-2 text-sm font-semibold transition-all duration-150 ${
                type === 'expense'
                  ? 'bg-[#1A73E8] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`min-h-[42px] rounded-xl py-2 text-sm font-semibold transition-all duration-150 ${
                type === 'income'
                  ? 'bg-[#00A859] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Income (Receive)
            </button>
          </div>

          <div>
            <label
              htmlFor="tx-amount"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              How much? ({currencySymbol})
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-lg font-bold text-slate-400 dark:text-slate-500">
                {currencySymbol}
              </span>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="100"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
                }}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-9 pr-4 font-mono text-xl font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[50, 100, 250, 500, 1000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleQuickAmount(val)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-slate-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-[#1A73E8] hover:text-[#1A73E8] active:translate-y-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  +{currencySymbol}
                  {val}
                </button>
              ))}
            </div>
            {errors.amount && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.amount}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="tx-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Category
              </label>
              <button
                type="button"
                onClick={() => setShowNewCat((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showNewCat ? 'Cancel' : 'Custom category'}</span>
              </button>
            </div>

            {!showNewCat ? (
              <select
                id="tx-category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  if (errors.categoryId) setErrors((p) => ({ ...p, categoryId: '' }));
                }}
                className={INPUT_CLASS}
              >
                {filteredCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="mt-2 space-y-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
                <input
                  id="new-cat-name"
                  type="text"
                  aria-label="Custom Category Name"
                  placeholder="e.g., Fruits, Coffee, Stationery"
                  value={newCatName}
                  onChange={(e) => {
                    setNewCatName(e.target.value);
                    setNewCatError('');
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5" role="group" aria-label="Category color">
                    {COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={`Color ${swatch}`}
                        onClick={() => setNewCatColor(swatch)}
                        className={`h-6 w-6 rounded-full border-2 ${
                          newCatColor === swatch
                            ? 'border-slate-900 dark:border-white scale-110'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCustomCategory}
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Create
                  </button>
                </div>
                {newCatError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{newCatError}</p>
                )}
              </div>
            )}
            {errors.categoryId && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.categoryId}</p>
            )}
          </div>

          {/* Paid Via / Received In + Inline Custom Option */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="tx-account"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {type === 'expense' ? 'Paid via' : 'Received in'}
              </label>
              <button
                type="button"
                onClick={() => setShowNewAcc((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showNewAcc ? 'Cancel' : 'Custom bank / wallet'}</span>
              </button>
            </div>

            {!showNewAcc ? (
              <select
                id="tx-account"
                value={accountId}
                onChange={(e) => {
                  setAccountId(e.target.value);
                  if (errors.accountId) setErrors((p) => ({ ...p, accountId: '' }));
                }}
                className={INPUT_CLASS}
              >
                {accounts.map((acc) => {
                  const bal = accountBalances.get(acc.id) ?? acc.openingBalance;
                  return (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({formatINR(bal, privacyMode, currencySymbol)})
                    </option>
                  );
                })}
              </select>
            ) : (
              <div className="mt-2 space-y-2.5 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="new-acc-name"
                    type="text"
                    aria-label="Custom Bank or Wallet Name"
                    placeholder="e.g., PhonePe, HDFC, Paytm"
                    value={newAccName}
                    onChange={(e) => {
                      setNewAccName(e.target.value);
                      setNewAccError('');
                    }}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                  />
                  <select
                    aria-label="Custom Account Type"
                    value={newAccKind}
                    onChange={(e) => setNewAccKind(e.target.value as BankAccount['kind'])}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:[color-scheme:dark]"
                  >
                    <option value="upi">UPI</option>
                    <option value="bank">Bank</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={handleAddCustomAccount}
                    className="rounded-xl bg-[#1A73E8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1565C0]"
                  >
                    Add & Select
                  </button>
                </div>
                {newAccError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{newAccError}</p>
                )}
              </div>
            )}
            {errors.accountId && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.accountId}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="tx-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Date
            </label>
            <input
              id="tx-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) setErrors((p) => ({ ...p, date: '' }));
              }}
              className={`${INPUT_CLASS} font-mono`}
            />
            {errors.date && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.date}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="tx-purpose"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {type === 'expense' ? 'What did you spend on?' : 'Where did it come from?'}
            </label>
            <input
              id="tx-purpose"
              type="text"
              placeholder={
                type === 'expense'
                  ? 'e.g., Mangoes, Metro ticket, Evening snacks'
                  : 'e.g., Monthly allowance, Internship stipend'
              }
              value={purpose}
              onChange={(e) => {
                setPurpose(e.target.value);
                if (errors.purpose) setErrors((p) => ({ ...p, purpose: '' }));
              }}
              className={INPUT_CLASS}
            />
            {errors.purpose && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.purpose}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="tx-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Notes (optional)
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              placeholder="Extra details so you remember why later..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-2xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`min-h-[44px] rounded-2xl px-6 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 ${
                type === 'expense'
                  ? 'bg-[#1A73E8] shadow-[0_6px_16px_-4px_rgba(26,115,232,0.45)] hover:bg-[#1565C0]'
                  : 'bg-[#00A859] shadow-[0_6px_16px_-4px_rgba(0,168,89,0.45)] hover:bg-[#00944E]'
              }`}
            >
              {editingTransaction ? 'Save Changes' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
