import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { suggestIdentifierColumns, type ColumnSuggestion } from './columnSuggester';
import { MAX_BATCH_SIZE } from '@/domain/types';

export interface FileInspectionSummary {
  fileName: string;
  fileSize: number;
  fileType: 'csv' | 'xlsx' | 'xls';
  sheetNames: string[];
  activeSheet: string;
  headers: string[];
  previewRows: string[][];
  totalRowEstimate: number;
  suggestions: ColumnSuggestion[];
  warnings: string[];
}

export function detectFileType(fileName: string): 'csv' | 'xlsx' | 'xls' | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) return 'csv';
  if (lower.endsWith('.xlsx')) return 'xlsx';
  if (lower.endsWith('.xls')) return 'xls';
  return null;
}

function normalizeMatrix(rows: unknown[][]): string[][] {
  return rows.map((row) =>
    Array.isArray(row) ? row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))) : [],
  );
}

export async function inspectUploadedFile(
  file: File,
  preferredSheet?: string,
): Promise<FileInspectionSummary> {
  const fileType = detectFileType(file.name);
  if (!fileType) {
    throw new Error('Unsupported file format. Please upload a CSV, XLSX, or XLS file.');
  }

  const warnings: string[] = [];

  if (fileType === 'csv') {
    const text = await file.text();
    if (!text.trim()) {
      throw new Error('The uploaded CSV file is empty.');
    }
    const parsed = Papa.parse<string[]>(text, {
      skipEmptyLines: false,
      dynamicTyping: false,
    });
    if (parsed.errors.length > 0) {
      warnings.push(
        `CSV parser reported ${parsed.errors.length} formatting notice(s) (first: ${parsed.errors[0].message}).`,
      );
    }
    const matrix = normalizeMatrix(parsed.data);
    const maxCols = Math.max(1, ...matrix.slice(0, 50).map((r) => r.length));
    const firstRow = matrix[0] ?? [];
    const headers = Array.from({ length: maxCols }, (_, i) => firstRow[i]?.trim() || `Column ${i + 1}`);
    const sampleRows = matrix.slice(1, 21);
    const suggestions = suggestIdentifierColumns(headers, sampleRows);
    const totalRowEstimate = Math.max(0, matrix.length - 1);
    if (totalRowEstimate > MAX_BATCH_SIZE) {
      warnings.push(
        `File appears to contain ${totalRowEstimate.toLocaleString()} rows, exceeding the ${MAX_BATCH_SIZE.toLocaleString()}-row limit.`,
      );
    }
    return {
      fileName: file.name,
      fileSize: file.size,
      fileType,
      sheetNames: ['CSV'],
      activeSheet: 'CSV',
      headers,
      previewRows: matrix.slice(0, 12),
      totalRowEstimate,
      suggestions,
      warnings,
    };
  }

  // XLSX / XLS — read securely with formulas & HTML disabled
  const buffer = await file.arrayBuffer();
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: 'array',
      cellFormula: false,
      cellHTML: false,
      cellNF: false,
      cellStyles: false,
      sheetStubs: false,
      raw: false,
    });
  } catch (err) {
    throw new Error(
      `Unable to parse spreadsheet (${err instanceof Error ? err.message : 'corrupted or encrypted file'}).`,
    );
  }

  if (!workbook.SheetNames.length) {
    throw new Error('The uploaded workbook contains no worksheets.');
  }

  const activeSheet =
    preferredSheet && workbook.SheetNames.includes(preferredSheet)
      ? preferredSheet
      : workbook.SheetNames[0];

  const sheet = workbook.Sheets[activeSheet];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
    raw: false,
  });

  if (rawMatrix.length === 0) {
    throw new Error(`Worksheet "${activeSheet}" is empty.`);
  }

  const matrix = normalizeMatrix(rawMatrix);
  const maxCols = Math.max(1, ...matrix.slice(0, 50).map((r) => r.length));
  const firstRow = matrix[0] ?? [];
  const headers = Array.from({ length: maxCols }, (_, i) => firstRow[i]?.trim() || `Column ${i + 1}`);
  const sampleRows = matrix.slice(1, 21);
  const suggestions = suggestIdentifierColumns(headers, sampleRows);
  const totalRowEstimate = Math.max(0, matrix.length - 1);

  if (totalRowEstimate > MAX_BATCH_SIZE) {
    warnings.push(
      `Worksheet "${activeSheet}" has ~${totalRowEstimate.toLocaleString()} rows, exceeding the ${MAX_BATCH_SIZE.toLocaleString()}-row limit.`,
    );
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    fileType,
    sheetNames: workbook.SheetNames,
    activeSheet,
    headers,
    previewRows: matrix.slice(0, 12),
    totalRowEstimate,
    suggestions,
    warnings,
  };
}

export async function extractColumnFromFile(options: {
  file: File;
  sheetName?: string;
  columnIndex: number;
  hasHeader: boolean;
  blankRowPolicy: 'preserve' | 'skip';
}): Promise<{ rows: string[]; warnings: string[]; truncated: boolean }> {
  const { file, sheetName, columnIndex, hasHeader, blankRowPolicy } = options;
  const fileType = detectFileType(file.name);
  if (!fileType) {
    throw new Error('Unsupported file format.');
  }

  const warnings: string[] = [];
  let rawColumn: string[] = [];

  if (fileType === 'csv') {
    const text = await file.text();
    const parsed = Papa.parse<string[]>(text, {
      skipEmptyLines: false,
      dynamicTyping: false,
    });
    const startIdx = hasHeader ? 1 : 0;
    for (let i = startIdx; i < parsed.data.length; i += 1) {
      const row = parsed.data[i];
      const cell = Array.isArray(row) ? String(row[columnIndex] ?? '') : '';
      rawColumn.push(cell);
    }
  } else {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {
      type: 'array',
      cellFormula: false,
      cellHTML: false,
      cellNF: false,
      cellStyles: false,
      sheetStubs: false,
      raw: false,
    });
    const activeSheet =
      sheetName && workbook.SheetNames.includes(sheetName) ? sheetName : workbook.SheetNames[0];
    const sheet = workbook.Sheets[activeSheet];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: true,
      raw: false,
    });
    const startIdx = hasHeader ? 1 : 0;
    for (let i = startIdx; i < matrix.length; i += 1) {
      const row = matrix[i];
      const cell =
        Array.isArray(row) && row[columnIndex] !== null && row[columnIndex] !== undefined
          ? String(row[columnIndex])
          : '';
      rawColumn.push(cell);
    }
  }

  if (blankRowPolicy === 'skip') {
    const before = rawColumn.length;
    rawColumn = rawColumn.filter((v) => v.trim().length > 0);
    const removed = before - rawColumn.length;
    if (removed > 0) {
      warnings.push(`Skipped ${removed.toLocaleString()} blank row(s) per import policy.`);
    }
  }

  let truncated = false;
  if (rawColumn.length > MAX_BATCH_SIZE) {
    warnings.push(
      `Batch exceeded ${MAX_BATCH_SIZE.toLocaleString()} rows; truncated from ${rawColumn.length.toLocaleString()} to ${MAX_BATCH_SIZE.toLocaleString()}.`,
    );
    rawColumn = rawColumn.slice(0, MAX_BATCH_SIZE);
    truncated = true;
  }

  return { rows: rawColumn, warnings, truncated };
}
