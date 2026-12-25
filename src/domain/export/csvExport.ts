import { sanitizeCsvCell } from './sanitize';
import { DATASET_VERSION, RULESET_VERSION } from '@/domain/reference/loader';
import type { BatchMetaRecord, ResultRecord } from '@/domain/types';

export interface ExportContext {
  meta: BatchMetaRecord;
  scope: 'all' | 'filtered' | 'valid' | 'invalid';
  exportedAt: string;
}

export function generateCsvBlob(results: ResultRecord[], ctx: ExportContext): Blob {
  const headerLines = [
    `# CIN & LLPIN Validator Export`,
    `# Scope: ${ctx.scope}`,
    `# Validation Mode: ${ctx.meta.mode}`,
    `# Exported At: ${ctx.exportedAt}`,
    `# Ruleset Version: ${RULESET_VERSION}`,
    `# Dataset Version: ${DATASET_VERSION}`,
    `# Notice: Structural validation only. Does NOT verify live MCA registry existence.`,
    `# Security: CSV formula-injection neutralization applied where cells start with =, +, -, @, TAB, or CR.`,
  ];

  const columns = [
    'Row #',
    'Original Input',
    'Normalized Input',
    'Identifier Type',
    'Category',
    'Duplicate?',
    'Duplicate Count',
    'Error Count',
    'Warning Count',
    'Errors',
    'Warnings',
    'NIC Status',
    'NIC Embedded Code',
    'NIC Summary',
    'Validation Mode',
    'Ruleset Version',
    'Dataset Version',
    'Source IDs',
    'Validated At',
  ];

  const rows: string[] = [
    ...headerLines,
    columns.map(sanitizeCsvCell).join(','),
  ];

  for (const r of results) {
    const line = [
      r.rowIndex + 1,
      r.originalInput,
      r.normalizedInput,
      r.identifierType,
      r.category,
      r.isDuplicate ? 'YES' : 'NO',
      r.duplicateCount,
      r.errors.length,
      r.warnings.length,
      r.errors.map((e) => `${e.code}: ${e.message}`).join(' | '),
      r.warnings.map((w) => `${w.code}: ${w.message}`).join(' | '),
      r.nicAssessment.status,
      r.nicAssessment.embeddedCode ?? '',
      r.nicAssessment.matches[0]?.description ?? r.nicAssessment.explanation,
      r.mode,
      r.rulesetVersion,
      r.datasetVersion,
      r.sourceIds.join('; '),
      r.validatedAt,
    ];
    rows.push(line.map(sanitizeCsvCell).join(','));
  }

  return new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
}
