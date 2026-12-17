import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileDown,
  FilePlus2,
  FileSpreadsheet,
  LogOut,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type { BankAccount, Category, Transaction } from '../types/finance';
import {
  buildExportFilename,
  exportTransactionsExcelCSV,
  filterTransactionsForExport,
  summarizeExportTransactions,
  type ExportRangeMode,
} from '../utils/exportHelpers';
import { buildStyledExcelWorkbook } from '../utils/excelWorkbook';
import { formatINR, formatMonthLabel } from '../utils/financeMath';
import {
  createRupeeFlowSpreadsheet,
  getSpreadsheetMetadata,
  listUserSpreadsheets,
  readSheetValues,
  WorkspaceAuthError,
  writeSheetValues,
  type DriveSpreadsheetFile,
  type SpreadsheetMetadata,
} from '../utils/googleSheetsApi';
import { parseSheetRowsToTransactions, transactionsToSheetRows } from '../utils/sheetsMapper';

interface TotalsExportSectionProps {
  selectedMonth: string;
  user: User | null;
  accessToken: string;
  transactions: Transaction[];
  categories: Category[];
  accounts: BankAccount[];
  currencySymbol: string;
  privacyMode: boolean;
  onAuthExpired: () => void;
  onSignOut: () => void;
  onImportFromSheet: (
    importedTransactions: Transaction[],
    newCategories: Category[],
    newAccounts: BankAccount[],
    replaceExisting: boolean,
  ) => void;
}

type ConfirmAction =
  | { kind: 'create'; title: string; rowsToSave: Transaction[]; periodLabel: string }
  | {
      kind: 'push';
      spreadsheet: SpreadsheetMetadata;
      sheetTitle: string;
      rowsToSave: Transaction[];
      periodLabel: string;
    }
  | null;

export function TotalsExportSection({
  selectedMonth,
  user,
  accessToken,
  transactions,
  categories,
  accounts,
  currencySymbol,
  privacyMode,
  onAuthExpired,
  onSignOut,
  onImportFromSheet,
}: TotalsExportSectionProps) {
  const [rangeMode, setRangeMode] = useState<ExportRangeMode>('monthly');
  const [exportMonth, setExportMonth] = useState(selectedMonth);
  const [startDate, setStartDate] = useState(`${selectedMonth}-01`);
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [showSheetsManager, setShowSheetsManager] = useState(false);
  const [files, setFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [hasLoadedFiles, setHasLoadedFiles] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);

  const [selectedMeta, setSelectedMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedSheetTitle, setSelectedSheetTitle] = useState('');
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);

  const [newSheetTitle, setNewSheetTitle] = useState('RupeeFlow Expenses');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [importPreview, setImportPreview] = useState<{
    transactions: Transaction[];
    newCategories: Category[];
    newAccounts: BankAccount[];
    skippedCount: number;
  } | null>(null);

  useEffect(() => {
    setExportMonth(selectedMonth);
  }, [selectedMonth]);

  const fmt = (val: number) => formatINR(val, privacyMode, currencySymbol);

  const activeFilter = useMemo(
    () => ({
      mode: rangeMode,
      monthKey: exportMonth,
      startDate,
      endDate,
    }),
    [rangeMode, exportMonth, startDate, endDate],
  );

  const filteredTransactions = useMemo(
    () => filterTransactionsForExport(transactions, activeFilter),
    [transactions, activeFilter],
  );

  const stats = useMemo(
    () => summarizeExportTransactions(filteredTransactions),
    [filteredTransactions],
  );

  const periodLabel = useMemo(() => {
    if (rangeMode === 'monthly') {
      return formatMonthLabel(exportMonth);
    }
    if (startDate && endDate) return `${startDate} to ${endDate}`;
    if (startDate) return `From ${startDate}`;
    if (endDate) return `Up to ${endDate}`;
    return 'All dates';
  }, [rangeMode, exportMonth, startDate, endDate]);

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadExcel = () => {
    if (filteredTransactions.length === 0) {
      setStatusMessage({
        type: 'error',
        text: `No transactions found for ${periodLabel}. Change the range or add an entry first.`,
      });
      return;
    }
    const workbookBytes = buildStyledExcelWorkbook(
      filteredTransactions,
      categories,
      accounts,
      periodLabel,
      currencySymbol,
    );
    const filename = buildExportFilename(activeFilter, 'xlsx');
    const buffer = workbookBytes.buffer.slice(
      workbookBytes.byteOffset,
      workbookBytes.byteOffset + workbookBytes.byteLength,
    ) as ArrayBuffer;
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerBlobDownload(blob, filename);

    setStatusMessage({
      type: 'success',
      text: `Downloaded formatted Excel report ${filename} (${filteredTransactions.length} entries for ${periodLabel}).`,
    });
  };

  const handleDownloadCsv = () => {
    if (filteredTransactions.length === 0) {
      setStatusMessage({
        type: 'error',
        text: `No transactions found for ${periodLabel}. Change the range or add an entry first.`,
      });
      return;
    }
    const csvContent = exportTransactionsExcelCSV(
      filteredTransactions,
      categories,
      accounts,
      periodLabel,
    );
    const filename = buildExportFilename(activeFilter, 'csv');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, filename);

    setStatusMessage({
      type: 'success',
      text: `Downloaded ${filename} (${filteredTransactions.length} entries for ${periodLabel}).`,
    });
  };

  const fetchFiles = useCallback(async () => {
    setIsLoadingFiles(true);
    setFilesError(null);
    try {
      const list = await listUserSpreadsheets(accessToken);
      setFiles(list);
      setHasLoadedFiles(true);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        onAuthExpired();
        return;
      }
      setFilesError(err instanceof Error ? err.message : 'Failed to load your Google Sheets.');
    } finally {
      setIsLoadingFiles(false);
    }
  }, [accessToken, onAuthExpired]);

  useEffect(() => {
    if (showSheetsManager && !hasLoadedFiles && !isLoadingFiles) {
      void fetchFiles();
    }
  }, [showSheetsManager, hasLoadedFiles, isLoadingFiles, fetchFiles]);

  const handleSelectSpreadsheet = async (fileId: string) => {
    setIsLoadingMeta(true);
    setStatusMessage(null);
    setImportPreview(null);
    try {
      const meta = await getSpreadsheetMetadata(accessToken, fileId);
      setSelectedMeta(meta);
      setSelectedSheetTitle(meta.sheets[0]?.title || '');
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        onAuthExpired();
        return;
      }
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not open that spreadsheet.',
      });
    } finally {
      setIsLoadingMeta(false);
    }
  };

  const handleExecuteConfirmedAction = async () => {
    if (!confirmAction) return;
    setIsSyncing(true);
    setStatusMessage(null);
    try {
      const rows = transactionsToSheetRows(confirmAction.rowsToSave, categories, accounts);
      if (confirmAction.kind === 'create') {
        const created = await createRupeeFlowSpreadsheet(accessToken, confirmAction.title, rows);
        setSelectedMeta(created);
        setSelectedSheetTitle(created.sheets[0]?.title || 'Transactions');
        setStatusMessage({
          type: 'success',
          text: `Created "${created.title}" in Google Drive with ${confirmAction.rowsToSave.length} entry(ies) (${confirmAction.periodLabel}).`,
        });
        await fetchFiles();
      } else if (confirmAction.kind === 'push') {
        await writeSheetValues(
          accessToken,
          confirmAction.spreadsheet.spreadsheetId,
          confirmAction.sheetTitle,
          rows,
        );
        setStatusMessage({
          type: 'success',
          text: `Saved ${confirmAction.rowsToSave.length} entry(ies) (${confirmAction.periodLabel}) to "${confirmAction.spreadsheet.title}".`,
        });
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        onAuthExpired();
        return;
      }
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save to Google Sheet.',
      });
    } finally {
      setIsSyncing(false);
      setConfirmAction(null);
    }
  };

  const handlePreviewImport = async () => {
    if (!selectedMeta || !selectedSheetTitle) return;
    setIsSyncing(true);
    setStatusMessage(null);
    try {
      const values = await readSheetValues(
        accessToken,
        selectedMeta.spreadsheetId,
        selectedSheetTitle,
      );
      const parsed = parseSheetRowsToTransactions(values, categories, accounts);
      setImportPreview(parsed);
      if (parsed.transactions.length === 0) {
        setStatusMessage({
          type: 'error',
          text: 'No valid transaction rows found in this tab. Make sure there is an Amount column.',
        });
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        onAuthExpired();
        return;
      }
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not read spreadsheet rows.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleApplyImport = (replaceExisting: boolean) => {
    if (!importPreview || importPreview.transactions.length === 0) return;
    onImportFromSheet(
      importPreview.transactions,
      importPreview.newCategories,
      importPreview.newAccounts,
      replaceExisting,
    );
    setStatusMessage({
      type: 'success',
      text: `Imported ${importPreview.transactions.length} transaction(s) from "${selectedSheetTitle}".`,
    });
    setImportPreview(null);
  };

  return (
    <section
      aria-label="Download and export expenses"
      className="rounded-3xl border border-blue-100/90 bg-white/95 p-5 shadow-[0_4px_20px_-6px_rgba(37,99,235,0.1)] sm:p-6 dark:border-slate-800 dark:bg-[#131C31]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            Download & Google Sheets Export
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Download a formatted Excel (.xlsx) workbook or sync to Google Sheets for a month or custom dates
          </p>
        </div>

        <div
          className="flex items-center gap-1 rounded-xl bg-blue-50/80 p-1 dark:bg-slate-800"
          role="group"
          aria-label="Export date range type"
        >
          <button
            type="button"
            onClick={() => setRangeMode('monthly')}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              rangeMode === 'monthly'
                ? 'bg-white text-[#1A73E8] shadow-xs dark:bg-slate-950 dark:text-blue-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setRangeMode('custom')}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              rangeMode === 'custom'
                ? 'bg-white text-[#1A73E8] shadow-xs dark:bg-slate-950 dark:text-blue-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Custom Range
          </button>
        </div>
      </div>

      {/* Date Range Controls */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {rangeMode === 'monthly' ? (
          <div className="sm:col-span-2">
            <label
              htmlFor="export-month-input"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300"
            >
              Choose Month
            </label>
            <input
              id="export-month-input"
              type="month"
              value={exportMonth}
              onChange={(e) => setExportMonth(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full max-w-xs rounded-xl border border-blue-100 bg-blue-50/40 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-[#1A73E8] focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-950 dark:[color-scheme:dark]"
            />
          </div>
        ) : (
          <>
            <div>
              <label
                htmlFor="export-start-date"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                From Date
              </label>
              <input
                id="export-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-blue-100 bg-blue-50/40 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-[#1A73E8] focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-950 dark:[color-scheme:dark]"
              />
            </div>
            <div>
              <label
                htmlFor="export-end-date"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                To Date
              </label>
              <input
                id="export-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-blue-100 bg-blue-50/40 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-[#1A73E8] focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-950 dark:[color-scheme:dark]"
              />
            </div>
          </>
        )}
      </div>

      {/* Warm Light-Yellow Range Summary Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FEF9C3]/75 px-4 py-3 text-sm dark:bg-amber-950/35">
        <span className="font-semibold text-amber-950 dark:text-amber-200">
          {periodLabel}: {stats.count} {stats.count === 1 ? 'entry' : 'entries'}
        </span>
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs font-bold tabular-nums">
          <span className="text-rose-700 dark:text-rose-300">Spent {fmt(stats.totalSpent)}</span>
          <span className="text-[#008E4B] dark:text-emerald-300">
            Received {fmt(stats.totalIncome)}
          </span>
        </div>
      </div>

      {/* Primary Download & Google Sheets Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleDownloadExcel}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1A73E8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_-4px_rgba(26,115,232,0.4)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#1565C0] active:translate-y-0"
        >
          <FileDown className="h-4 w-4" aria-hidden="true" />
          <span>Download Excel (.xlsx)</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-blue-100 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>CSV</span>
        </button>

        <button
          type="button"
          onClick={() => setShowSheetsManager((cur) => !cur)}
          aria-expanded={showSheetsManager}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-200 bg-[#E6F9EE] px-4 py-2.5 text-sm font-semibold text-[#008E4B] transition-all duration-150 hover:-translate-y-0.5 hover:bg-emerald-100/80 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
        >
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          <span>{showSheetsManager ? 'Hide Google Sheets' : 'Sync with Google Sheets'}</span>
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium ${
            statusMessage.type === 'success'
              ? 'border-emerald-200 bg-[#E6F9EE] text-[#008E4B] dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Integrated Google Sheets Sync & Import Drawer inside Totals */}
      {showSheetsManager && (
        <div className="mt-6 space-y-6 border-t border-blue-100 pt-6 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Google account: <strong className="text-slate-900 dark:text-white">{user?.displayName || user?.email || 'Connected'}</strong>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchFiles()}
                disabled={isLoadingFiles}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-blue-100 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoadingFiles ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-blue-100 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {selectedMeta && (
            <div className="border-b border-blue-100 pb-6 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {selectedMeta.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Load rows from this tab or save the {filteredTransactions.length} filtered ({periodLabel}) entry(ies)
                  </p>
                </div>

                {selectedMeta.spreadsheetUrl && (
                  <a
                    href={selectedMeta.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-blue-100 bg-blue-50/50 px-3 py-1.5 text-xs font-semibold text-[#1A73E8] hover:bg-blue-100/60 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
                  >
                    <span>Open in Google Sheets</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="totals-sheet-tab-select"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Sheet Tab
                  </label>
                  <select
                    id="totals-sheet-tab-select"
                    value={selectedSheetTitle}
                    onChange={(e) => {
                      setSelectedSheetTitle(e.target.value);
                      setImportPreview(null);
                    }}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-blue-100 bg-blue-50/40 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1A73E8] focus:bg-white focus:outline-none dark:focus:bg-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {selectedMeta.sheets.map((sheet) => (
                      <option key={sheet.sheetId} value={sheet.title}>
                        {sheet.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isSyncing || !selectedSheetTitle}
                    onClick={() => void handlePreviewImport()}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-blue-100 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-[#1A73E8] hover:text-[#1A73E8] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Load Rows</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSyncing || !selectedSheetTitle}
                    onClick={() =>
                      setConfirmAction({
                        kind: 'push',
                        spreadsheet: selectedMeta,
                        sheetTitle: selectedSheetTitle,
                        rowsToSave: filteredTransactions,
                        periodLabel,
                      })
                    }
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#00A859] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00944E] disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Range to Sheet</span>
                  </button>
                </div>
              </div>

              {importPreview && importPreview.transactions.length > 0 && (
                <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/50 dark:bg-blue-950/30">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Found {importPreview.transactions.length} transaction(s) in "{selectedSheetTitle}"
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {importPreview.newCategories.length > 0
                      ? `${importPreview.newCategories.length} new custom category(ies) will be added. `
                      : ''}
                    {importPreview.skippedCount > 0
                      ? `${importPreview.skippedCount} blank or non-numeric row(s) skipped.`
                      : ''}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyImport(false)}
                      className="min-h-[38px] rounded-xl bg-[#1A73E8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1565C0]"
                    >
                      Merge with Entries
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyImport(true)}
                      className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      Replace Entries
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportPreview(null)}
                      className="min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Create New Google Sheet
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Save your {periodLabel} entries into a new spreadsheet in Google Drive
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setConfirmAction({
                    kind: 'create',
                    title: newSheetTitle.trim() || `RupeeFlow (${periodLabel})`,
                    rowsToSave: filteredTransactions,
                    periodLabel,
                  });
                }}
                className="mt-3 space-y-2.5"
              >
                <input
                  type="text"
                  aria-label="New spreadsheet name"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  placeholder={`RupeeFlow (${periodLabel})`}
                  className="min-h-[42px] w-full rounded-xl border border-blue-100 bg-blue-50/40 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1A73E8] focus:bg-white focus:outline-none dark:focus:bg-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#00A859] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00944E] disabled:opacity-50"
                >
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  <span>Create & Save to Drive</span>
                </button>
              </form>
            </div>

            <div className="lg:col-span-7">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Your Google Drive Sheets
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Pick an existing spreadsheet to load or update
              </p>

              {isLoadingFiles ? (
                <div className="mt-3 space-y-2.5" aria-label="Loading spreadsheets">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-12 animate-pulse rounded-xl bg-blue-50 dark:bg-slate-800/70"
                    />
                  ))}
                </div>
              ) : filesError ? (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                  <p>{filesError}</p>
                  <button
                    type="button"
                    onClick={() => void fetchFiles()}
                    className="mt-1.5 font-bold underline"
                  >
                    Try again
                  </button>
                </div>
              ) : files.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  No spreadsheets found in your Google Drive yet.
                </p>
              ) : (
                <ul className="mt-3 max-h-60 divide-y divide-blue-50 overflow-y-auto dark:divide-slate-800/80">
                  {files.map((file) => {
                    const isSelected = selectedMeta?.spreadsheetId === file.id;
                    const modified = file.modifiedTime
                      ? new Date(file.modifiedTime).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '';

                    return (
                      <li key={file.id} className="flex items-center justify-between gap-2 py-2">
                        <button
                          type="button"
                          onClick={() => void handleSelectSpreadsheet(file.id)}
                          disabled={isLoadingMeta}
                          className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors ${
                            isSelected
                              ? 'bg-[#E6F9EE] dark:bg-emerald-950/40'
                              : 'hover:bg-blue-50/60 dark:hover:bg-slate-900'
                          }`}
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F9EE] text-[#00A859] dark:bg-emerald-950/70 dark:text-[#22C55E]">
                            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                              {file.name}
                            </span>
                            {modified && (
                              <span className="block text-xs text-slate-500 dark:text-slate-400">
                                Updated {modified}
                              </span>
                            )}
                          </span>
                        </button>

                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${file.name} in Google Sheets`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-blue-50 hover:text-[#1A73E8] dark:hover:bg-slate-800"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal for Any Google Workspace Create or Update */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="totals-sheets-confirm-title"
        >
          <div className="w-full max-w-md rounded-3xl border border-blue-100 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3
              id="totals-sheets-confirm-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {confirmAction.kind === 'create'
                ? 'Create Google Sheet in Drive?'
                : 'Update Google Sheet?'}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {confirmAction.kind === 'create'
                ? `This will create a new spreadsheet named "${confirmAction.title}" in your Google Drive with ${confirmAction.rowsToSave.length} RupeeFlow entry(ies) for ${confirmAction.periodLabel}.`
                : `This will replace the rows in "${confirmAction.sheetTitle}" inside "${confirmAction.spreadsheet.title}" with ${confirmAction.rowsToSave.length} entry(ies) for ${confirmAction.periodLabel}.`}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => setConfirmAction(null)}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void handleExecuteConfirmedAction()}
                className="min-h-[42px] rounded-xl bg-[#00A859] px-5 py-2 text-sm font-semibold text-white hover:bg-[#00944E] disabled:opacity-60"
              >
                {isSyncing
                  ? 'Saving...'
                  : confirmAction.kind === 'create'
                    ? 'Confirm & Create'
                    : 'Confirm & Update Sheet'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
