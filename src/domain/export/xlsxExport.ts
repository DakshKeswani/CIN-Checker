import * as XLSX from 'xlsx';
import {
  DATASET_VERSION,
  REFERENCE_MANIFEST,
  RULESET_VERSION,
  SOURCE_REGISTER,
} from '@/domain/reference/loader';
import type { ResultRecord } from '@/domain/types';
import type { ExportContext } from './csvExport';

export function generateXlsxBlob(results: ResultRecord[], ctx: ExportContext): Blob {
  const wb = XLSX.utils.book_new();

  // 1. Overview Sheet
  const counts = results.reduce(
    (acc, r) => {
      acc[r.category] += 1;
      if (r.isDuplicate) acc.duplicates += 1;
      if (r.warnings.length > 0) acc.withWarnings += 1;
      return acc;
    },
    { valid: 0, invalid: 0, incomplete: 0, unrecognised: 0, duplicates: 0, withWarnings: 0 },
  );

  const overviewRows = [
    ['CIN & LLPIN Validator — Validation Report'],
    [],
    ['Export Scope', ctx.scope],
    ['Exported At (ISO)', ctx.exportedAt],
    ['Batch Source', ctx.meta.fileName ?? ctx.meta.sourceType],
    ['Validation Mode', ctx.meta.mode],
    ['Ruleset Version', RULESET_VERSION],
    ['Reference Dataset Version', DATASET_VERSION],
    [],
    ['Summary Metric', 'Count'],
    ['Total Exported Rows', results.length],
    ['Valid (Structurally)', counts.valid],
    ['Invalid', counts.invalid],
    ['Incomplete', counts.incomplete],
    ['Unrecognised', counts.unrecognised],
    ['Rows With Warnings', counts.withWarnings],
    ['Duplicate Rows', counts.duplicates],
    [],
    ['Important Limitations'],
    [
      'Structural validation only. A "valid" result does NOT confirm live MCA registry issuance or active entity status.',
    ],
    [
      'LLPINs (AAA-NNNN) do not encode state, ROC office, industry (NIC), incorporation year, or company classification.',
    ],
    [
      'Historical NIC subsets are curated baselines; NIC 2025 uses 6 digits while CIN embeds 5 digits.',
    ],
  ];
  const wsOverview = XLSX.utils.aoa_to_sheet(overviewRows);
  wsOverview['!cols'] = [{ wch: 30 }, { wch: 70 }];
  XLSX.utils.book_append_sheet(wb, wsOverview, 'Overview');

  // 2. Results Sheet
  const resultData = results.map((r) => ({
    'Row #': r.rowIndex + 1,
    'Original Input': r.originalInput,
    'Normalized Input': r.normalizedInput,
    'Identifier Type': r.identifierType,
    Category: r.category,
    Duplicate: r.isDuplicate ? 'YES' : 'NO',
    'Duplicate Count': r.duplicateCount,
    'Error Count': r.errors.length,
    'Warning Count': r.warnings.length,
    'NIC Status': r.nicAssessment.status,
    'NIC Embedded Code': r.nicAssessment.embeddedCode ?? '',
    'Validation Mode': r.mode,
    'Ruleset Version': r.rulesetVersion,
    'Dataset Version': r.datasetVersion,
    'Source IDs': r.sourceIds.join('; '),
    'Validated At': r.validatedAt,
  }));
  const wsResults = XLSX.utils.json_to_sheet(resultData);
  XLSX.utils.book_append_sheet(wb, wsResults, 'Results');

  // 3. Errors & Warnings Sheet
  const issueRows: Array<Record<string, unknown>> = [];
  for (const r of results) {
    for (const err of r.errors) {
      issueRows.push({
        'Row #': r.rowIndex + 1,
        'Normalized Input': r.normalizedInput,
        Severity: 'ERROR',
        Code: err.code,
        Component: err.component ?? 'overall',
        Message: err.message,
        Suggestion: err.suggestion ?? '',
      });
    }
    for (const warn of r.warnings) {
      issueRows.push({
        'Row #': r.rowIndex + 1,
        'Normalized Input': r.normalizedInput,
        Severity: 'WARNING',
        Code: warn.code,
        Component: warn.component ?? 'overall',
        Message: warn.message,
        Suggestion: warn.suggestion ?? '',
      });
    }
  }
  const wsIssues =
    issueRows.length > 0
      ? XLSX.utils.json_to_sheet(issueRows)
      : XLSX.utils.aoa_to_sheet([['No errors or warnings recorded for exported scope.']]);
  XLSX.utils.book_append_sheet(wb, wsIssues, 'Errors & Warnings');

  // 4. Methodology & Sources Sheet
  const methodRows: Array<Array<string | number>> = [
    ['Methodology & Source Register'],
    ['Dataset Version', REFERENCE_MANIFEST.datasetVersion],
    ['Ruleset Version', REFERENCE_MANIFEST.rulesetVersion],
    ['Manifest Generated At', REFERENCE_MANIFEST.generatedAt],
    [],
    ['Source ID', 'Title', 'Publisher', 'Status', 'Source Date', 'URL', 'Notes'],
    ...SOURCE_REGISTER.map((s) => [
      s.sourceId,
      s.title,
      s.publisher,
      s.verificationStatus,
      s.sourceDate ?? 'Undated',
      s.url,
      s.notes ?? '',
    ]),
    [],
    ['Reference File', 'Records', 'SHA-256'],
    ...REFERENCE_MANIFEST.files.map((f) => [f.path, f.recordCount, f.sha256]),
  ];
  const wsMethod = XLSX.utils.aoa_to_sheet(methodRows);
  wsMethod['!cols'] = [{ wch: 24 }, { wch: 48 }, { wch: 30 }, { wch: 18 }, { wch: 14 }, { wch: 40 }, { wch: 50 }];
  XLSX.utils.book_append_sheet(wb, wsMethod, 'Methodology & Sources');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
