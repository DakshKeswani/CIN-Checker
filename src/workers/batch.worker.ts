/// <reference lib="webworker" />

import { db, queryResults } from '@/data/db';
import { generateCsvBlob } from '@/domain/export/csvExport';
import { generateXlsxBlob } from '@/domain/export/xlsxExport';
import { extractColumnFromFile, inspectUploadedFile } from '@/domain/import/fileParser';
import { DATASET_VERSION, RULESET_VERSION } from '@/domain/reference/loader';
import {
  DEFAULT_CHUNK_SIZE,
  MAX_BATCH_SIZE,
  type BatchCounts,
  type BatchMetaRecord,
  type InputRowRecord,
  type ResultRecord,
} from '@/domain/types';
import { validateOne } from '@/domain/validation/engine';
import type { WorkerCommand, WorkerEvent } from './protocol';

let cancelRequested = false;

function emit(event: WorkerEvent): void {
  self.postMessage(event);
}

function emptyCounts(): BatchCounts {
  return {
    valid: 0,
    invalid: 0,
    incomplete: 0,
    unrecognised: 0,
    withWarnings: 0,
    duplicates: 0,
  };
}

async function handleBatch(cmd: Extract<WorkerCommand, { type: 'START_BATCH' }>): Promise<void> {
  cancelRequested = false;
  const chunkSize = cmd.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const startedAt = new Date().toISOString();

  emit({
    type: 'BATCH_PROGRESS',
    requestId: cmd.requestId,
    stage: 'ingesting',
    processedRows: 0,
    totalRows: 0,
    percent: 0,
    etaSeconds: null,
    counts: emptyCounts(),
  });

  let rows: string[] = [];

  if (cmd.resumeFromRow && cmd.resumeFromRow > 0) {
    const stored = await db.inputRows.orderBy('rowIndex').toArray();
    rows = stored.map((r) => r.rawValue);
  } else if (cmd.file) {
    const extracted = await extractColumnFromFile({
      file: cmd.file,
      sheetName: cmd.sheetName,
      columnIndex: cmd.columnIndex ?? 0,
      hasHeader: cmd.hasHeader ?? true,
      blankRowPolicy: cmd.blankRowPolicy,
    });
    rows = extracted.rows;
  } else if (cmd.rawLines) {
    rows =
      cmd.blankRowPolicy === 'skip'
        ? cmd.rawLines.filter((l) => l.trim().length > 0)
        : cmd.rawLines;
    if (rows.length > MAX_BATCH_SIZE) {
      rows = rows.slice(0, MAX_BATCH_SIZE);
    }
  }

  const totalRows = rows.length;
  const counts = emptyCounts();

  const meta: BatchMetaRecord = {
    id: 'current',
    batchId: cmd.batchId,
    sourceType: cmd.sourceType,
    fileName: cmd.fileName,
    sheetName: cmd.sheetName,
    columnName: cmd.columnName,
    blankRowPolicy: cmd.blankRowPolicy,
    mode: cmd.mode,
    rulesetVersion: RULESET_VERSION,
    datasetVersion: DATASET_VERSION,
    status: 'processing',
    totalRows,
    processedRows: 0,
    lastCheckpointRow: 0,
    startedAt,
    counts,
  };

  // Clear previous batch & write inputRows if fresh run
  let quotaError = false;
  if (!cmd.resumeFromRow) {
    try {
      await db.transaction('rw', db.batchMeta, db.inputRows, db.results, async () => {
        await db.results.clear();
        await db.inputRows.clear();
        await db.batchMeta.put(meta);
        const inputRecords: InputRowRecord[] = rows.map((rawValue, rowIndex) => ({
          rowIndex,
          rawValue,
          isBlank: rawValue.trim().length === 0,
        }));
        for (let i = 0; i < inputRecords.length; i += 2000) {
          await db.inputRows.bulkPut(inputRecords.slice(i, i + 2000));
        }
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'QuotaExceededError') {
        quotaError = true;
      } else {
        throw err;
      }
    }
  }

  if (quotaError) {
    emit({
      type: 'WORKER_ERROR',
      requestId: cmd.requestId,
      code: 'STORAGE_QUOTA_EXCEEDED',
      message: 'Browser storage quota exceeded while saving batch. Free up browser storage and try again.',
      recoverable: false,
    });
    return;
  }

  // First pass: duplicate frequency map across normalized inputs
  const freqMap = new Map<string, number>();
  const startRow = cmd.resumeFromRow ?? 0;
  const validatedAt = new Date().toISOString();
  const perfStart = performance.now();
  let chunksDone = 0;

  for (let i = 0; i < totalRows; i += chunkSize) {
    if (cancelRequested) {
      meta.status = 'cancelled';
      await db.batchMeta.put(meta);
      emit({ type: 'BATCH_CANCELLED', requestId: cmd.requestId, processedRows: i });
      return;
    }

    const end = Math.min(totalRows, i + chunkSize);
    const chunkResults: ResultRecord[] = [];

    for (let r = i; r < end; r += 1) {
      const res = validateOne(rows[r], r, cmd.mode, validatedAt);
      const key = res.normalizedInput;
      if (key.length > 0) {
        freqMap.set(key, (freqMap.get(key) ?? 0) + 1);
      }

      counts[res.category] += 1;
      if (res.warnings.length > 0) counts.withWarnings += 1;

      chunkResults.push({
        ...res,
        hasWarnings: res.warnings.length > 0 ? 1 : 0,
        duplicateFlag: 0,
        nicStatus: res.nicAssessment.status,
      });
    }

    if (i >= startRow) {
      try {
        await db.results.bulkPut(chunkResults);
        meta.processedRows = end;
        meta.lastCheckpointRow = end;
        meta.counts = { ...counts };
        await db.batchMeta.put(meta);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'QuotaExceededError') {
          emit({
            type: 'WORKER_ERROR',
            requestId: cmd.requestId,
            code: 'STORAGE_QUOTA_EXCEEDED',
            message: 'Browser storage quota exceeded during processing.',
            recoverable: false,
          });
          return;
        }
        throw err;
      }
    }

    chunksDone += 1;
    const elapsedSec = (performance.now() - perfStart) / 1000;
    const rate = end / Math.max(elapsedSec, 0.001);
    const remaining = totalRows - end;
    const etaSeconds =
      chunksDone >= 3 && remaining > 0 ? Math.max(0, Math.round(remaining / rate)) : null;

    emit({
      type: 'BATCH_PROGRESS',
      requestId: cmd.requestId,
      stage: 'validating',
      processedRows: end,
      totalRows,
      percent: totalRows === 0 ? 100 : Math.min(92, Math.round((end / totalRows) * 92)),
      etaSeconds,
      counts: { ...counts },
    });

    emit({
      type: 'BATCH_CHECKPOINT',
      requestId: cmd.requestId,
      lastCheckpointRow: end,
    });
  }

  // Second pass: update duplicate counts without merging or removing rows
  emit({
    type: 'BATCH_PROGRESS',
    requestId: cmd.requestId,
    stage: 'indexing_duplicates',
    processedRows: totalRows,
    totalRows,
    percent: 95,
    etaSeconds: null,
    counts: { ...counts },
  });

  let duplicateRows = 0;
  const dupKeys = new Set<string>();
  for (const [k, count] of freqMap.entries()) {
    if (count > 1) dupKeys.add(k);
  }

  if (dupKeys.size > 0) {
    const allKeys = Array.from(dupKeys);
    for (let i = 0; i < allKeys.length; i += 200) {
      const slice = allKeys.slice(i, i + 200);
      const matching = await db.results.where('normalizedInput').anyOf(slice).toArray();
      for (const rec of matching) {
        const c = freqMap.get(rec.normalizedInput) ?? 1;
        rec.duplicateCount = c;
        rec.isDuplicate = c > 1;
        rec.duplicateFlag = c > 1 ? 1 : 0;
        duplicateRows += 1;
      }
      await db.results.bulkPut(matching);
    }
  }

  counts.duplicates = duplicateRows;
  meta.counts = { ...counts };
  meta.status = 'completed';
  meta.processedRows = totalRows;
  meta.lastCheckpointRow = totalRows;
  meta.completedAt = new Date().toISOString();

  await db.batchMeta.put(meta);

  emit({
    type: 'BATCH_COMPLETE',
    requestId: cmd.requestId,
    summary: meta,
  });
}

async function handleExport(cmd: Extract<WorkerCommand, { type: 'EXPORT_BATCH' }>): Promise<void> {
  const meta = await db.batchMeta.get('current');
  if (!meta) {
    emit({
      type: 'WORKER_ERROR',
      requestId: cmd.requestId,
      code: 'NO_BATCH',
      message: 'No processed batch found in browser storage.',
      recoverable: true,
    });
    return;
  }

  let rows: ResultRecord[];
  switch (cmd.scope) {
    case 'valid':
      rows = await queryResults({ categories: ['valid'], sortBy: 'rowIndex', sortDir: 'asc' });
      break;
    case 'invalid':
      rows = await queryResults({ categories: ['invalid'], sortBy: 'rowIndex', sortDir: 'asc' });
      break;
    case 'filtered':
      rows = await queryResults(cmd.filterSpec ?? {});
      break;
    case 'all':
    default:
      rows = await queryResults({ sortBy: 'rowIndex', sortDir: 'asc' });
      break;
  }

  const ctx = {
    meta,
    scope: cmd.scope,
    exportedAt: new Date().toISOString(),
  };

  const blob = cmd.format === 'csv' ? generateCsvBlob(rows, ctx) : generateXlsxBlob(rows, ctx);
  const stamp = ctx.exportedAt.slice(0, 19).replaceAll(':', '-');
  const fileName = `cin-llpin-${cmd.scope}-${stamp}.${cmd.format}`;

  emit({
    type: 'EXPORT_READY',
    requestId: cmd.requestId,
    blob,
    fileName,
    rowCount: rows.length,
  });
}

self.onmessage = async (event: MessageEvent<WorkerCommand>) => {
  const cmd = event.data;
  try {
    switch (cmd.type) {
      case 'INSPECT_FILE': {
        const payload = await inspectUploadedFile(cmd.file, cmd.sheetName);
        emit({ type: 'FILE_INSPECTED', requestId: cmd.requestId, payload });
        break;
      }
      case 'START_BATCH':
        await handleBatch(cmd);
        break;
      case 'CANCEL_BATCH':
        cancelRequested = true;
        break;
      case 'EXPORT_BATCH':
        await handleExport(cmd);
        break;
    }
  } catch (err) {
    emit({
      type: 'WORKER_ERROR',
      requestId: cmd.requestId,
      code: 'WORKER_EXCEPTION',
      message: err instanceof Error ? err.message : 'Unexpected worker error.',
      recoverable: true,
    });
  }
};
