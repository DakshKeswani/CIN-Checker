import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AlertTriangle, ArrowLeft, ArrowRight, FileSpreadsheet, Sparkles } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { workerClient } from '@/workers/client';

export function ImportPage() {
  const navigate = useNavigate();
  const pendingImport = useUiStore((s) => s.pendingImport);
  const setPendingImport = useUiStore((s) => s.setPendingImport);
  const validationMode = useUiStore((s) => s.validationMode);
  const setProcessing = useUiStore((s) => s.setProcessing);
  const resetFilterSpec = useUiStore((s) => s.resetFilterSpec);
  const [switchingSheet, setSwitchingSheet] = useState(false);

  const { file, inspection, selectedSheet, selectedColumn, hasHeader, blankRowPolicy } =
    pendingImport;

  if (!file || !inspection) {
    return (
      <div className="glass-surface mx-auto max-w-xl rounded-2xl p-8 text-center space-y-4">
        <FileSpreadsheet className="mx-auto h-10 w-10 text-[var(--accent)]" />
        <h1 className="text-xl font-semibold">No spreadsheet selected</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Upload a CSV, XLSX, or XLS file from the Input workspace to map columns and preview rows.
        </p>
        <Link to="/input" className="btn-primary">
          <ArrowLeft className="h-4 w-4" />
          Back to Input
        </Link>
      </div>
    );
  }

  const handleSheetChange = (sheetName: string) => {
    setSwitchingSheet(true);
    const reqId = workerClient.nextRequestId();
    const unsub = workerClient.subscribe((event) => {
      if (event.requestId !== reqId) return;
      unsub();
      setSwitchingSheet(false);
      if (event.type === 'FILE_INSPECTED') {
        const best = event.payload.suggestions[0]?.columnIndex ?? 0;
        setPendingImport({
          inspection: event.payload,
          selectedSheet: sheetName,
          selectedColumn: best,
        });
      }
    });
    workerClient.send({ type: 'INSPECT_FILE', requestId: reqId, file, sheetName });
  };

  const handleValidate = () => {
    const batchId = crypto.randomUUID();
    const reqId = workerClient.nextRequestId();
    const colName = inspection.headers[selectedColumn] ?? `Column ${selectedColumn + 1}`;
    resetFilterSpec();
    setProcessing({
      active: true,
      requestId: reqId,
      stage: 'ingesting',
      processedRows: 0,
      totalRows: inspection.totalRowEstimate,
      percent: 0,
      etaSeconds: null,
      errorMessage: null,
      counts: { valid: 0, invalid: 0, incomplete: 0, unrecognised: 0, withWarnings: 0, duplicates: 0 },
    });
    workerClient.send({
      type: 'START_BATCH',
      requestId: reqId,
      batchId,
      sourceType: inspection.fileType,
      mode: validationMode,
      blankRowPolicy,
      fileName: file.name,
      sheetName: selectedSheet,
      columnName: colName,
      file,
      columnIndex: selectedColumn,
      hasHeader,
    });
    navigate('/processing');
  };

  const topSuggestion = inspection.suggestions[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Configure Import</h1>
          <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
            {inspection.fileName} · {(inspection.fileSize / 1024).toFixed(1)} KB · ~
            {inspection.totalRowEstimate.toLocaleString()} rows
          </p>
        </div>
        <Link to="/input" className="btn-secondary text-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Change File
        </Link>
      </div>

      {inspection.warnings.length > 0 && (
        <div className="glass-surface rounded-xl border-amber-500/30 p-4 space-y-1">
          {inspection.warnings.map((w, i) => (
            <p key={i} className="flex items-start gap-2 text-sm text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {w}
            </p>
          ))}
        </div>
      )}

      <div className="glass-surface rounded-2xl p-6 space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="sheet-select" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Worksheet
            </label>
            <select
              id="sheet-select"
              value={selectedSheet}
              disabled={switchingSheet || inspection.sheetNames.length <= 1}
              onChange={(e) => handleSheetChange(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm"
            >
              {inspection.sheetNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="column-select" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              CIN / LLPIN Column
            </label>
            <select
              id="column-select"
              value={selectedColumn}
              onChange={(e) => setPendingImport({ selectedColumn: Number(e.target.value) })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm"
            >
              {inspection.headers.map((header, idx) => (
                <option key={idx} value={idx}>
                  {header} (Col {idx + 1})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="blank-policy" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Blank Rows
            </label>
            <select
              id="blank-policy"
              value={blankRowPolicy}
              onChange={(e) =>
                setPendingImport({ blankRowPolicy: e.target.value as 'preserve' | 'skip' })
              }
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm"
            >
              <option value="preserve">Preserve as Incomplete (default)</option>
              <option value="skip">Skip blank rows</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={hasHeader}
              onChange={(e) => setPendingImport({ hasHeader: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--accent)]"
            />
            First row contains column headers
          </label>

          {topSuggestion && topSuggestion.score > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-accent)] bg-[var(--accent-soft)] px-3 py-1 text-xs text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Suggested: <strong>{topSuggestion.columnName}</strong> ({topSuggestion.reason})
            </span>
          )}
        </div>

        {/* Preview table */}
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-input)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2 font-mono">#</th>
                {inspection.headers.map((h, idx) => (
                  <th
                    key={idx}
                    className={`whitespace-nowrap px-3 py-2 font-medium ${
                      idx === selectedColumn
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-x border-[var(--border-accent)]'
                        : ''
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
              {inspection.previewRows.slice(hasHeader ? 1 : 0, 9).map((row, rIdx) => (
                <tr key={rIdx}>
                  <td className="px-3 py-2 text-[var(--text-muted)]">{rIdx + 1}</td>
                  {inspection.headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className={`max-w-[220px] truncate px-3 py-2 ${
                        cIdx === selectedColumn ? 'bg-[var(--accent-soft)]/50' : ''
                      }`}
                    >
                      {row[cIdx] ?? ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={switchingSheet}
            onClick={handleValidate}
            className="btn-primary px-6 py-2.5"
          >
            Validate Records
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
