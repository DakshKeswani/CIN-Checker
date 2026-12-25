import type { FileInspectionSummary } from '@/domain/import/fileParser';
import type {
  BatchCounts,
  BatchMetaRecord,
  ExportFilterSpec,
  ValidationMode,
} from '@/domain/types';

export type WorkerCommand =
  | { type: 'INSPECT_FILE'; requestId: string; file: File; sheetName?: string }
  | {
      type: 'START_BATCH';
      requestId: string;
      batchId: string;
      sourceType: 'paste' | 'csv' | 'xlsx' | 'xls';
      mode: ValidationMode;
      chunkSize?: number;
      blankRowPolicy: 'preserve' | 'skip';
      fileName?: string;
      sheetName?: string;
      columnName?: string;
      rawLines?: string[];
      file?: File;
      columnIndex?: number;
      hasHeader?: boolean;
      resumeFromRow?: number;
    }
  | { type: 'CANCEL_BATCH'; requestId: string }
  | {
      type: 'EXPORT_BATCH';
      requestId: string;
      format: 'csv' | 'xlsx';
      scope: 'all' | 'filtered' | 'valid' | 'invalid';
      filterSpec?: ExportFilterSpec;
    };

export type WorkerEvent =
  | { type: 'FILE_INSPECTED'; requestId: string; payload: FileInspectionSummary }
  | {
      type: 'BATCH_PROGRESS';
      requestId: string;
      stage: 'ingesting' | 'validating' | 'indexing_duplicates' | 'persisting';
      processedRows: number;
      totalRows: number;
      percent: number;
      etaSeconds: number | null;
      counts: BatchCounts;
    }
  | { type: 'BATCH_CHECKPOINT'; requestId: string; lastCheckpointRow: number }
  | { type: 'BATCH_COMPLETE'; requestId: string; summary: BatchMetaRecord }
  | { type: 'BATCH_CANCELLED'; requestId: string; processedRows: number }
  | { type: 'EXPORT_READY'; requestId: string; blob: Blob; fileName: string; rowCount: number }
  | { type: 'WORKER_ERROR'; requestId: string; code: string; message: string; recoverable: boolean };
