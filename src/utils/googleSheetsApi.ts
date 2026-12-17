import { SHEET_HEADERS } from './sheetsMapper';

export class WorkspaceAuthError extends Error {
  constructor(message = 'Your Google session expired. Please sign in again.') {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SpreadsheetTabInfo {
  sheetId: number;
  title: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  sheets: SpreadsheetTabInfo[];
}

async function workspaceFetch(url: string, accessToken: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiMsg = data?.error?.message || `Google API request failed (${res.status})`;
    throw new Error(apiMsg);
  }
  return data;
}

export async function listUserSpreadsheets(accessToken: string): Promise<DriveSpreadsheetFile[]> {
  const q = encodeURIComponent(
    "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
  );
  const fields = encodeURIComponent('files(id,name,modifiedTime,webViewLink)');
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=modifiedTime%20desc&pageSize=25`;
  const data = await workspaceFetch(url, accessToken);
  return Array.isArray(data.files) ? data.files : [];
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string,
): Promise<SpreadsheetMetadata> {
  const fields = encodeURIComponent(
    'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)',
  );
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=${fields}`;
  const data = await workspaceFetch(url, accessToken);

  const sheets: SpreadsheetTabInfo[] = Array.isArray(data.sheets)
    ? data.sheets.map((s: { properties?: { sheetId?: number; title?: string } }) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title || 'Sheet1',
      }))
    : [];

  return {
    spreadsheetId: data.spreadsheetId || spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl: data.spreadsheetUrl,
    sheets,
  };
}

export async function createRupeeFlowSpreadsheet(
  accessToken: string,
  title: string,
  initialRows?: (string | number)[][],
): Promise<SpreadsheetMetadata> {
  const sheetTitle = 'Transactions';
  const createUrl = 'https://sheets.googleapis.com/v4/spreadsheets';
  const created = await workspaceFetch(createUrl, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: title.trim() || 'RupeeFlow Expenses' },
      sheets: [{ properties: { title: sheetTitle } }],
    }),
  });

  const spreadsheetId = created.spreadsheetId as string;
  const rowsToWrite = initialRows && initialRows.length > 0 ? initialRows : [[...SHEET_HEADERS]];
  await writeSheetValues(accessToken, spreadsheetId, sheetTitle, rowsToWrite);

  return {
    spreadsheetId,
    title: created.properties?.title || title,
    spreadsheetUrl: created.spreadsheetUrl,
    sheets: [{ sheetId: 0, title: sheetTitle }],
  };
}

export async function readSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
): Promise<(string | number)[][]> {
  const escaped = `'${sheetTitle.replace(/'/g, "''")}'!A1:I1000`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(escaped)}`;
  const data = await workspaceFetch(url, accessToken);
  return Array.isArray(data.values) ? data.values : [];
}

export async function writeSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: (string | number)[][],
): Promise<void> {
  const escaped = `'${sheetTitle.replace(/'/g, "''")}'!A1:I1000`;
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(escaped)}:clear`;
  await workspaceFetch(clearUrl, accessToken, {
    method: 'POST',
    body: JSON.stringify({}),
  });

  const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(escaped)}?valueInputOption=USER_ENTERED`;
  await workspaceFetch(updateUrl, accessToken, {
    method: 'PUT',
    body: JSON.stringify({
      range: escaped,
      majorDimension: 'ROWS',
      values: rows,
    }),
  });
}
