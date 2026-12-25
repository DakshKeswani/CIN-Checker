import Dexie, { type Table } from 'dexie';
import type {
  BatchMetaRecord,
  ExportFilterSpec,
  InputRowRecord,
  ResultRecord,
  SettingsRecord,
} from '@/domain/types';

export class ValidatorDatabase extends Dexie {
  batchMeta!: Table<BatchMetaRecord, 'current'>;
  inputRows!: Table<InputRowRecord, number>;
  results!: Table<ResultRecord, number>;
  settings!: Table<SettingsRecord, 'preferences'>;

  constructor() {
    super('cin_llpin_validator_v1');
    this.version(1).stores({
      batchMeta: 'id',
      inputRows: 'rowIndex',
      results: 'rowIndex, category, identifierType, normalizedInput, hasWarnings, duplicateFlag, nicStatus',
      settings: 'id',
    });
  }
}

export const db = new ValidatorDatabase();

export async function getStorageEstimate(): Promise<{
  usageBytes: number | null;
  quotaBytes: number | null;
}> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usageBytes: est.usage ?? null,
        quotaBytes: est.quota ?? null,
      };
    } catch {
      return { usageBytes: null, quotaBytes: null };
    }
  }
  return { usageBytes: null, quotaBytes: null };
}

export async function clearCurrentBatch(): Promise<void> {
  await db.transaction('rw', db.batchMeta, db.inputRows, db.results, async () => {
    await db.results.clear();
    await db.inputRows.clear();
    await db.batchMeta.delete('current');
  });
}

export async function getBatchMeta(): Promise<BatchMetaRecord | undefined> {
  try {
    return await db.batchMeta.get('current');
  } catch {
    return undefined;
  }
}

export function matchesFilter(record: ResultRecord, filter: ExportFilterSpec): boolean {
  if (filter.categories && filter.categories.length > 0) {
    if (!filter.categories.includes(record.category)) return false;
  }
  if (filter.identifierTypes && filter.identifierTypes.length > 0) {
    if (!filter.identifierTypes.includes(record.identifierType)) return false;
  }
  if (filter.nicStatuses && filter.nicStatuses.length > 0) {
    if (!filter.nicStatuses.includes(record.nicStatus)) return false;
  }
  if (filter.onlyDuplicates && !record.isDuplicate) return false;
  if (filter.onlyWarnings && record.warnings.length === 0) return false;

  if (filter.search && filter.search.trim().length > 0) {
    const q = filter.search.trim().toLowerCase();
    const inNorm = record.normalizedInput.toLowerCase().includes(q);
    const inOrig = record.originalInput.toLowerCase().includes(q);
    const inErr = record.errors.some((e) => e.message.toLowerCase().includes(q) || e.code.toLowerCase().includes(q));
    if (!inNorm && !inOrig && !inErr) return false;
  }
  return true;
}

export async function queryResults(filter: ExportFilterSpec): Promise<ResultRecord[]> {
  let rows: ResultRecord[];
  const hasSingleCategory = filter.categories && filter.categories.length === 1;
  if (hasSingleCategory) {
    rows = await db.results.where('category').equals(filter.categories![0]).toArray();
  } else {
    rows = await db.results.toArray();
  }

  const filtered = rows.filter((r) => matchesFilter(r, filter));
  const sortBy = filter.sortBy ?? 'rowIndex';
  const dir = filter.sortDir === 'desc' ? -1 : 1;

  filtered.sort((a, b) => {
    switch (sortBy) {
      case 'category':
        return a.category.localeCompare(b.category) * dir || (a.rowIndex - b.rowIndex);
      case 'identifierType':
        return a.identifierType.localeCompare(b.identifierType) * dir || (a.rowIndex - b.rowIndex);
      case 'normalizedInput':
        return a.normalizedInput.localeCompare(b.normalizedInput) * dir || (a.rowIndex - b.rowIndex);
      case 'duplicateCount':
        return (a.duplicateCount - b.duplicateCount) * dir || (a.rowIndex - b.rowIndex);
      case 'rowIndex':
      default:
        return (a.rowIndex - b.rowIndex) * dir;
    }
  });

  return filtered;
}
