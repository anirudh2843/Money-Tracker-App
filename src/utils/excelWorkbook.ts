import { strToU8, zipSync } from 'fflate';
import type { BankAccount, Category, Transaction } from '../types/finance';
import { summarizeExportTransactions } from './exportHelpers';

function escapeXml(value: string): string {
  const sanitized = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return sanitized
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(indexZeroBased: number): string {
  let n = indexZeroBased + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function formatReadableExcelDate(dateStr: string): string {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;
  const [, y, m, d] = match;
  return new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function strCell(ref: string, text: string, styleIdx: number): string {
  return `<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t xml:space="preserve">${escapeXml(
    text,
  )}</t></is></c>`;
}

function numCell(ref: string, value: number, styleIdx: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `<c r="${ref}" s="${styleIdx}"><v>${safe}</v></c>`;
}

// Style indices matching stylesXml() cellXfs order:
const STYLE = {
  DEFAULT: 0,
  BANNER_TITLE: 1,
  SUBTITLE: 2,
  KPI_LABEL_SPENT: 3,
  KPI_VAL_SPENT: 4,
  KPI_LABEL_INCOME: 5,
  KPI_VAL_INCOME: 6,
  KPI_LABEL_SAVED: 7,
  KPI_VAL_SAVED: 8,
  KPI_LABEL_COUNT: 9,
  KPI_VAL_COUNT: 10,
  TABLE_HEADER: 11,
  TABLE_HEADER_RIGHT: 12,
  CELL_EVEN: 13,
  CELL_ODD: 14,
  CELL_CENTER_EVEN: 15,
  CELL_CENTER_ODD: 16,
  TYPE_INCOME: 17,
  TYPE_EXPENSE: 18,
  AMT_INCOME_EVEN: 19,
  AMT_INCOME_ODD: 20,
  AMT_EXPENSE_EVEN: 21,
  AMT_EXPENSE_ODD: 22,
  TOTAL_LABEL: 23,
  TOTAL_AMT: 24,
  PCT_EVEN: 25,
  PCT_ODD: 26,
  NUM_CENTER_EVEN: 27,
  NUM_CENTER_ODD: 28,
} as const;

function buildStylesXml(currencySymbol: string): string {
  const safeCurr = escapeXml(currencySymbol || '₹');
  const currFormat = `"${safeCurr}"#,##0.##`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="${currFormat}"/>
    <numFmt numFmtId="165" formatCode="0.0%"/>
  </numFmts>
  <fonts count="10">
    <font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="15"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font>
    <font><b/><sz val="9"/><color rgb="FFBE123C"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FFBE123C"/><name val="Calibri"/></font>
    <font><b/><sz val="9"/><color rgb="FF047857"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF047857"/><name val="Calibri"/></font>
    <font><b/><sz val="9"/><color rgb="FF1D4ED8"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF1D4ED8"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="10">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1A73E8"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEFF6FF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFE4E6"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF9C3"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="medium"><color rgb="FF1E3A8A"/></top>
      <bottom style="double"><color rgb="FF1E3A8A"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="29">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="4" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="6" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="8" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="9" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="9" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="5" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="7" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="164" fontId="8" fillId="7" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="0" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;
}

function buildLedgerSheetXml(
  transactions: Transaction[],
  categories: Category[],
  accounts: BankAccount[],
  periodLabel: string,
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const stats = summarizeExportTransactions(transactions);
  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const rowsXml: string[] = [];

  // Row 1: Merged Title Banner
  rowsXml.push(
    `<row r="1" ht="34" customHeight="1">${strCell(
      'A1',
      `RupeeFlow Report — ${periodLabel}`,
      STYLE.BANNER_TITLE,
    )}${['B1', 'C1', 'D1', 'E1', 'F1', 'G1'].map((ref) => strCell(ref, '', STYLE.BANNER_TITLE)).join('')}</row>`,
  );

  // Row 2: Subtitle Bar
  rowsXml.push(
    `<row r="2" ht="22" customHeight="1">${strCell(
      'A2',
      `Exported on ${generatedOn}  •  ${stats.count} ${stats.count === 1 ? 'entry' : 'entries'}`,
      STYLE.SUBTITLE,
    )}${['B2', 'C2', 'D2', 'E2', 'F2', 'G2'].map((ref) => strCell(ref, '', STYLE.SUBTITLE)).join('')}</row>`,
  );

  // Row 3: Spacer
  rowsXml.push(`<row r="3" ht="10" customHeight="1"/>`);

  // Row 4: KPI Labels
  rowsXml.push(
    `<row r="4" ht="20" customHeight="1">${strCell('A4', 'TOTAL SPENT', STYLE.KPI_LABEL_SPENT)}${strCell(
      'B4',
      '',
      STYLE.KPI_LABEL_SPENT,
    )}${strCell('C4', 'TOTAL RECEIVED', STYLE.KPI_LABEL_INCOME)}${strCell(
      'D4',
      '',
      STYLE.KPI_LABEL_INCOME,
    )}${strCell('E4', 'NET SAVED', STYLE.KPI_LABEL_SAVED)}${strCell(
      'F4',
      '',
      STYLE.KPI_LABEL_SAVED,
    )}${strCell('G4', 'ENTRIES', STYLE.KPI_LABEL_COUNT)}</row>`,
  );

  // Row 5: KPI Values
  rowsXml.push(
    `<row r="5" ht="28" customHeight="1">${numCell('A5', stats.totalSpent, STYLE.KPI_VAL_SPENT)}${strCell(
      'B5',
      '',
      STYLE.KPI_VAL_SPENT,
    )}${numCell('C5', stats.totalIncome, STYLE.KPI_VAL_INCOME)}${strCell(
      'D5',
      '',
      STYLE.KPI_VAL_INCOME,
    )}${numCell('E5', stats.netSaved, STYLE.KPI_VAL_SAVED)}${strCell(
      'F5',
      '',
      STYLE.KPI_VAL_SAVED,
    )}${numCell('G5', stats.count, STYLE.KPI_VAL_COUNT)}</row>`,
  );

  // Row 6: Spacer
  rowsXml.push(`<row r="6" ht="12" customHeight="1"/>`);

  // Row 7: Table Headers (Frozen below)
  const headers = [
    { label: 'Date', style: STYLE.TABLE_HEADER },
    { label: 'Type', style: STYLE.TABLE_HEADER },
    { label: 'Amount', style: STYLE.TABLE_HEADER_RIGHT },
    { label: 'Category', style: STYLE.TABLE_HEADER },
    { label: 'Paid Via / Account', style: STYLE.TABLE_HEADER },
    { label: 'Description', style: STYLE.TABLE_HEADER },
    { label: 'Notes', style: STYLE.TABLE_HEADER },
  ];
  rowsXml.push(
    `<row r="7" ht="28" customHeight="1">${headers
      .map((h, i) => strCell(`${colLetter(i)}7`, h.label, h.style))
      .join('')}</row>`,
  );

  // Data Rows (Row 8+)
  transactions.forEach((tx, idx) => {
    const r = 8 + idx;
    const isOdd = idx % 2 === 1;
    const isIncome = tx.type === 'income';
    const textStyle = isOdd ? STYLE.CELL_ODD : STYLE.CELL_EVEN;
    const centerStyle = isOdd ? STYLE.CELL_CENTER_ODD : STYLE.CELL_CENTER_EVEN;
    const amtStyle = isIncome
      ? isOdd
        ? STYLE.AMT_INCOME_ODD
        : STYLE.AMT_INCOME_EVEN
      : isOdd
        ? STYLE.AMT_EXPENSE_ODD
        : STYLE.AMT_EXPENSE_EVEN;

    const noteLen = (tx.notes || '').length + (tx.purpose || '').length;
    const rowHeight = noteLen > 60 ? 36 : 25;

    rowsXml.push(
      `<row r="${r}" ht="${rowHeight}" customHeight="1">${strCell(
        `A${r}`,
        formatReadableExcelDate(tx.date),
        centerStyle,
      )}${strCell(
        `B${r}`,
        isIncome ? 'Received' : 'Expense',
        isIncome ? STYLE.TYPE_INCOME : STYLE.TYPE_EXPENSE,
      )}${numCell(`C${r}`, tx.amount, amtStyle)}${strCell(
        `D${r}`,
        catMap.get(tx.categoryId) || 'Other',
        textStyle,
      )}${strCell(`E${r}`, accMap.get(tx.accountId) || 'Account', textStyle)}${strCell(
        `F${r}`,
        tx.purpose,
        textStyle,
      )}${strCell(`G${r}`, tx.notes || '-', textStyle)}</row>`,
    );
  });

  // Summary Total Footer Row
  const totalRow = 8 + transactions.length;
  rowsXml.push(
    `<row r="${totalRow}" ht="28" customHeight="1">${strCell(
      `A${totalRow}`,
      'Total Spent',
      STYLE.TOTAL_LABEL,
    )}${strCell(`B${totalRow}`, '', STYLE.TOTAL_LABEL)}${numCell(
      `C${totalRow}`,
      stats.totalSpent,
      STYLE.TOTAL_AMT,
    )}${strCell(`D${totalRow}`, 'Net Saved', STYLE.TOTAL_LABEL)}${numCell(
      `E${totalRow}`,
      stats.netSaved,
      STYLE.TOTAL_AMT,
    )}${strCell(
      `F${totalRow}`,
      `${stats.count} total transactions`,
      STYLE.TOTAL_LABEL,
    )}${strCell(`G${totalRow}`, '', STYLE.TOTAL_LABEL)}</row>`,
  );

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView tabSelected="1" workbookViewId="0">
      <pane ySplit="7" topLeftCell="A8" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="22"/>
  <cols>
    <col min="1" max="1" width="16" customWidth="1"/>
    <col min="2" max="2" width="14" customWidth="1"/>
    <col min="3" max="3" width="18" customWidth="1"/>
    <col min="4" max="4" width="24" customWidth="1"/>
    <col min="5" max="5" width="22" customWidth="1"/>
    <col min="6" max="6" width="32" customWidth="1"/>
    <col min="7" max="7" width="34" customWidth="1"/>
  </cols>
  <sheetData>
    ${rowsXml.join('\n    ')}
  </sheetData>
  <mergeCells count="6">
    <mergeCell ref="A1:G1"/>
    <mergeCell ref="A2:G2"/>
    <mergeCell ref="A4:B4"/>
    <mergeCell ref="C4:D4"/>
    <mergeCell ref="E4:F4"/>
    <mergeCell ref="A5:B5"/>
  </mergeCells>
</worksheet>`;
}

function buildCategorySummarySheetXml(
  transactions: Transaction[],
  categories: Category[],
  periodLabel: string,
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const totals = new Map<string, { name: string; count: number; total: number }>();
  let totalSpent = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    totalSpent += tx.amount;
    const name = catMap.get(tx.categoryId) || 'Other';
    const cur = totals.get(name) || { name, count: 0, total: 0 };
    totals.set(name, { name, count: cur.count + 1, total: cur.total + tx.amount });
  }

  const sorted = Array.from(totals.values()).sort((a, b) => b.total - a.total);
  const rowsXml: string[] = [];

  rowsXml.push(
    `<row r="1" ht="32" customHeight="1">${strCell(
      'A1',
      `Category Spending Summary — ${periodLabel}`,
      STYLE.BANNER_TITLE,
    )}${['B1', 'C1', 'D1'].map((ref) => strCell(ref, '', STYLE.BANNER_TITLE)).join('')}</row>`,
  );
  rowsXml.push(`<row r="2" ht="10" customHeight="1"/>`);
  rowsXml.push(
    `<row r="3" ht="26" customHeight="1">${strCell('A3', 'Category', STYLE.TABLE_HEADER)}${strCell(
      'B3',
      'Entries',
      STYLE.TABLE_HEADER_RIGHT,
    )}${strCell('C3', 'Total Spent', STYLE.TABLE_HEADER_RIGHT)}${strCell(
      'D3',
      'Share %',
      STYLE.TABLE_HEADER_RIGHT,
    )}</row>`,
  );

  sorted.forEach((item, idx) => {
    const r = 4 + idx;
    const isOdd = idx % 2 === 1;
    const ratio = totalSpent > 0 ? item.total / totalSpent : 0;
    rowsXml.push(
      `<row r="${r}" ht="24" customHeight="1">${strCell(
        `A${r}`,
        item.name,
        isOdd ? STYLE.CELL_ODD : STYLE.CELL_EVEN,
      )}${numCell(
        `B${r}`,
        item.count,
        isOdd ? STYLE.NUM_CENTER_ODD : STYLE.NUM_CENTER_EVEN,
      )}${numCell(
        `C${r}`,
        Number(item.total.toFixed(2)),
        isOdd ? STYLE.AMT_EXPENSE_ODD : STYLE.AMT_EXPENSE_EVEN,
      )}${numCell(`D${r}`, Number(ratio.toFixed(4)), isOdd ? STYLE.PCT_ODD : STYLE.PCT_EVEN)}</row>`,
    );
  });

  const totalRow = 4 + sorted.length;
  rowsXml.push(
    `<row r="${totalRow}" ht="26" customHeight="1">${strCell(
      `A${totalRow}`,
      'Grand Total',
      STYLE.TOTAL_LABEL,
    )}${numCell(
      `B${totalRow}`,
      sorted.reduce((sum, i) => sum + i.count, 0),
      STYLE.TOTAL_LABEL,
    )}${numCell(`C${totalRow}`, Number(totalSpent.toFixed(2)), STYLE.TOTAL_AMT)}${numCell(
      `D${totalRow}`,
      totalSpent > 0 ? 1 : 0,
      STYLE.TOTAL_AMT,
    )}</row>`,
  );

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="22"/>
  <cols>
    <col min="1" max="1" width="28" customWidth="1"/>
    <col min="2" max="2" width="14" customWidth="1"/>
    <col min="3" max="3" width="20" customWidth="1"/>
    <col min="4" max="4" width="16" customWidth="1"/>
  </cols>
  <sheetData>
    ${rowsXml.join('\n    ')}
  </sheetData>
  <mergeCells count="1">
    <mergeCell ref="A1:D1"/>
  </mergeCells>
</worksheet>`;
}

export function buildStyledExcelWorkbook(
  transactions: Transaction[],
  categories: Category[],
  accounts: BankAccount[],
  periodLabel: string,
  currencySymbol = '₹',
): Uint8Array {
  // Check non-overlapping KPI merges carefully:
  // Row 1: A1:G1, Row 2: A2:G2, Row 4: A4:B4, C4:D4, E4:F4, Row 5: A5:B5, C5:D5, E5:F5
  const rawLedgerSheet = buildLedgerSheetXml(transactions, categories, accounts, periodLabel).replace(
    `<mergeCells count="6">
    <mergeCell ref="A1:G1"/>
    <mergeCell ref="A2:G2"/>
    <mergeCell ref="A4:B4"/>
    <mergeCell ref="C4:D4"/>
    <mergeCell ref="E4:F4"/>
    <mergeCell ref="A5:B5"/>
  </mergeCells>`,
    `<mergeCells count="8">
    <mergeCell ref="A1:G1"/>
    <mergeCell ref="A2:G2"/>
    <mergeCell ref="A4:B4"/>
    <mergeCell ref="C4:D4"/>
    <mergeCell ref="E4:F4"/>
    <mergeCell ref="A5:B5"/>
    <mergeCell ref="C5:D5"/>
    <mergeCell ref="E5:F5"/>
  </mergeCells>`,
  );

  const summarySheet = buildCategorySummarySheetXml(transactions, categories, periodLabel);
  const styles = buildStylesXml(currencySymbol);

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Expenses Report" sheetId="1" r:id="rId1"/>
    <sheet name="Category Summary" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return zipSync({
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rootRels),
    'xl/workbook.xml': strToU8(workbookXml),
    'xl/_rels/workbook.xml.rels': strToU8(workbookRels),
    'xl/styles.xml': strToU8(styles),
    'xl/worksheets/sheet1.xml': strToU8(rawLedgerSheet),
    'xl/worksheets/sheet2.xml': strToU8(summarySheet),
  });
}
