import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useVirtualizer } from '@tanstack/react-virtual';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  ArrowUpDown,
  Copy,
  Download,
  ExternalLink,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { clearCurrentBatch, getBatchMeta, queryResults } from '@/data/db';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useResolvedIsLight } from '@/app/AppShell';
import { useUiStore } from '@/store/uiStore';
import { workerClient } from '@/workers/client';
import type {
  BatchMetaRecord,
  ResultRecord,
  ValidationCategory,
} from '@/domain/types';

const DistributionChart = lazy(() => import('@/components/charts/DistributionChart'));

export function ResultsPage() {
  const navigate = useNavigate();
  const isLight = useResolvedIsLight();
  const filterSpec = useUiStore((s) => s.filterSpec);
  const setFilterSpec = useUiStore((s) => s.setFilterSpec);
  const resetFilterSpec = useUiStore((s) => s.resetFilterSpec);
  const inspectorRowIndex = useUiStore((s) => s.inspectorRowIndex);
  const setInspectorRowIndex = useUiStore((s) => s.setInspectorRowIndex);
  const setExplorerSeed = useUiStore((s) => s.setExplorerSeed);

  const [meta, setMeta] = useState<BatchMetaRecord | null>(null);
  const [rows, setRows] = useState<ResultRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [searchDraft, setSearchDraft] = useState(filterSpec.search ?? '');

  const parentRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const m = await getBatchMeta();
    setMeta(m ?? null);
    if (m) {
      const list = await queryResults(filterSpec);
      setRows(list);
    } else {
      setRows([]);
    }
    setLoading(false);
  }, [filterSpec]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Debounced search
  useEffect(() => {
    const id = setTimeout(() => {
      if (searchDraft !== (filterSpec.search ?? '')) {
        setFilterSpec({ search: searchDraft });
      }
    }, 180);
    return () => clearTimeout(id);
  }, [searchDraft, filterSpec.search, setFilterSpec]);

  // Worker export listener
  useEffect(() => {
    const unsub = workerClient.subscribe((event) => {
      if (event.type === 'EXPORT_READY') {
        setExporting(null);
        const url = URL.createObjectURL(event.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = event.fileName;
        a.click();
        URL.revokeObjectURL(url);
        setExportNotice(`Downloaded ${event.fileName} (${event.rowCount.toLocaleString()} rows).`);
      } else if (event.type === 'WORKER_ERROR') {
        setExporting(null);
        setExportNotice(`Export error: ${event.message}`);
      }
    });
    return unsub;
  }, []);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 52,
    overscan: 16,
  });

  const toggleCategory = (cat: ValidationCategory) => {
    const current = filterSpec.categories ?? [];
    const next = current.includes(cat) ? current.filter((c) => c !== cat) : [...current, cat];
    setFilterSpec({ categories: next });
  };

  const toggleSort = (col: 'rowIndex' | 'category' | 'identifierType' | 'normalizedInput' | 'duplicateCount') => {
    if (filterSpec.sortBy === col) {
      setFilterSpec({ sortDir: filterSpec.sortDir === 'asc' ? 'desc' : 'asc' });
    } else {
      setFilterSpec({ sortBy: col, sortDir: 'asc' });
    }
  };

  const triggerExport = (format: 'csv' | 'xlsx', scope: 'all' | 'filtered' | 'valid' | 'invalid') => {
    setExportNotice(null);
    setExporting(`${scope}-${format}`);
    workerClient.send({
      type: 'EXPORT_BATCH',
      requestId: workerClient.nextRequestId(),
      format,
      scope,
      filterSpec: scope === 'filtered' ? filterSpec : undefined,
    });
  };

  const handleDeleteBatch = async () => {
    await clearCurrentBatch();
    setMeta(null);
    setRows([]);
    resetFilterSpec();
  };

  const selectedRecord =
    inspectorRowIndex !== null ? rows.find((r) => r.rowIndex === inspectorRowIndex) ?? null : null;

  if (loading && !meta) {
    return (
      <div className="glass-surface rounded-2xl p-10 text-center text-sm text-[var(--text-secondary)]">
        Loading stored validation batch…
      </div>
    );
  }

  if (!meta) {
    return (
      <div className="glass-surface mx-auto max-w-xl rounded-2xl p-10 text-center space-y-4">
        <h1 className="text-2xl font-semibold">No validation results yet</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Paste identifiers or import a CSV/XLSX/XLS file to run local structural validation.
        </p>
        <Link to="/input" className="btn-primary">
          Start Validation
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Validation Results</h1>
          <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
            {meta.fileName ?? meta.sourceType.toUpperCase()} · {meta.mode.toUpperCase()} mode ·
            Ruleset v{meta.rulesetVersion} · Dataset v{meta.datasetVersion}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/input" className="btn-secondary text-xs">
            New Batch
          </Link>
          <button
            type="button"
            onClick={handleDeleteBatch}
            className="btn-secondary text-xs text-rose-400 hover:border-rose-500/40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete Batch
          </button>
        </div>
      </div>

      {/* Dominant Focal Element: Validation Summary + Distribution */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="glass-surface rounded-2xl p-5 lg:col-span-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]/60 p-3.5">
            <div className="text-xs text-[var(--text-muted)]">Total Processed</div>
            <div className="mt-1 font-mono text-2xl font-semibold">
              {meta.totalRows.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--status-valid-border)] bg-[var(--status-valid-bg)] p-3.5">
            <div className="text-xs text-[var(--status-valid)]">Valid (Structural)</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[var(--status-valid)]">
              {meta.counts.valid.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--status-invalid-border)] bg-[var(--status-invalid-bg)] p-3.5">
            <div className="text-xs text-[var(--status-invalid)]">Invalid</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[var(--status-invalid)]">
              {meta.counts.invalid.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--status-incomplete-border)] bg-[var(--status-incomplete-bg)] p-3.5">
            <div className="text-xs text-[var(--status-incomplete)]">Incomplete</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[var(--status-incomplete)]">
              {meta.counts.incomplete.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--status-unrecognised-border)] bg-[var(--status-unrecognised-bg)] p-3.5">
            <div className="text-xs text-[var(--status-unrecognised)]">Unrecognised</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[var(--status-unrecognised)]">
              {meta.counts.unrecognised.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]/60 p-3.5">
            <div className="text-xs text-[var(--text-muted)]">Duplicates · Warnings</div>
            <div className="mt-1 font-mono text-lg font-semibold">
              {meta.counts.duplicates.toLocaleString()} · {meta.counts.withWarnings.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-4 lg:col-span-5">
          <Suspense fallback={<div className="flex h-48 items-center justify-center text-xs text-[var(--text-muted)]">Loading chart…</div>}>
            <DistributionChart counts={meta.counts} isLight={isLight} />
          </Suspense>
        </div>
      </div>

      {/* Export Controls */}
      <div className="glass-surface flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <Download className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>Export traceable report (CSV formula-protected · 4-sheet XLSX):</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'filtered', 'valid', 'invalid'] as const).map((scope) => (
            <div key={scope} className="inline-flex overflow-hidden rounded-lg border border-[var(--border-subtle)]">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => triggerExport('csv', scope)}
                className="bg-[var(--bg-input)] px-2.5 py-1.5 text-xs font-medium capitalize hover:bg-[var(--bg-surface-hover)]"
              >
                {scope} CSV
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => triggerExport('xlsx', scope)}
                className="border-l border-[var(--border-subtle)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs font-medium capitalize text-[var(--accent)] hover:brightness-110"
              >
                XLSX
              </button>
            </div>
          ))}
        </div>
      </div>

      {exportNotice && (
        <div role="status" className="rounded-lg border border-[var(--border-accent)] bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent)]">
          {exportNotice}
        </div>
      )}

      {/* Search & Filters */}
      <div className="glass-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search identifier, error code, or message…"
              aria-label="Search validation results"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] py-2 pr-3 pl-9 text-sm focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['valid', 'invalid', 'incomplete', 'unrecognised'] as const).map((cat) => {
              const active = (filterSpec.categories ?? []).includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setFilterSpec({ onlyDuplicates: !filterSpec.onlyDuplicates })}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filterSpec.onlyDuplicates
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              Duplicates only
            </button>
            <button
              type="button"
              onClick={() => setFilterSpec({ onlyWarnings: !filterSpec.onlyWarnings })}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filterSpec.onlyWarnings
                  ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              With warnings
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            Showing <strong className="font-mono text-[var(--text-primary)]">{rows.length.toLocaleString()}</strong>{' '}
            of {meta.totalRows.toLocaleString()} records (click any row to inspect)
          </span>
          {(filterSpec.search ||
            (filterSpec.categories?.length ?? 0) > 0 ||
            filterSpec.onlyDuplicates ||
            filterSpec.onlyWarnings) && (
            <button
              type="button"
              onClick={() => {
                setSearchDraft('');
                resetFilterSpec();
              }}
              className="text-[var(--accent)] hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Virtualized Table */}
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
          <div className="grid grid-cols-[68px_minmax(200px,1.5fr)_84px_118px_82px_92px_minmax(160px,1.2fr)] gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            <button type="button" onClick={() => toggleSort('rowIndex')} className="inline-flex items-center gap-1 text-left">
              Row <ArrowUpDown className="h-3 w-3" />
            </button>
            <button type="button" onClick={() => toggleSort('normalizedInput')} className="inline-flex items-center gap-1 text-left">
              Identifier <ArrowUpDown className="h-3 w-3" />
            </button>
            <button type="button" onClick={() => toggleSort('identifierType')} className="inline-flex items-center gap-1 text-left">
              Type <ArrowUpDown className="h-3 w-3" />
            </button>
            <button type="button" onClick={() => toggleSort('category')} className="inline-flex items-center gap-1 text-left">
              Status <ArrowUpDown className="h-3 w-3" />
            </button>
            <button type="button" onClick={() => toggleSort('duplicateCount')} className="inline-flex items-center gap-1 text-left">
              Dup <ArrowUpDown className="h-3 w-3" />
            </button>
            <div>NIC</div>
            <div>Primary Issue / Note</div>
          </div>

          <div ref={parentRef} className="h-[460px] overflow-auto">
            {rows.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                No records match the current filters.
              </div>
            ) : (
              <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}>
                {rowVirtualizer.getVirtualItems().map((vRow) => {
                  const rec = rows[vRow.index];
                  return (
                    <button
                      key={rec.rowIndex}
                      type="button"
                      onClick={() => setInspectorRowIndex(rec.rowIndex)}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: `${vRow.size}px`,
                        transform: `translateY(${vRow.start}px)`,
                      }}
                      className="grid grid-cols-[68px_minmax(200px,1.5fr)_84px_118px_82px_92px_minmax(160px,1.2fr)] items-center gap-2 border-b border-[var(--border-subtle)] px-3 text-left text-xs transition-colors hover:bg-[var(--bg-surface-hover)]"
                    >
                      <span className="font-mono text-[var(--text-muted)]">{rec.rowIndex + 1}</span>
                      <span className="truncate font-mono text-[var(--text-primary)]">
                        {rec.originalInput || '∅ (blank)'}
                      </span>
                      <span className="font-mono text-[var(--text-secondary)]">{rec.identifierType}</span>
                      <span>
                        <StatusBadge category={rec.category} />
                      </span>
                      <span>
                        {rec.isDuplicate ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                            <Copy className="h-2.5 w-2.5" /> ×{rec.duplicateCount}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </span>
                      <span className="truncate text-[11px] capitalize text-[var(--text-secondary)]">
                        {rec.nicAssessment.status === 'not_applicable' ? 'N/A' : rec.nicAssessment.status}
                      </span>
                      <span className="truncate text-[var(--text-muted)]">
                        {rec.errors[0]?.message ??
                          (rec.warnings.length > 0 ? `${rec.warnings.length} warning(s)` : 'OK')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Record Inspection Drawer */}
      <Dialog.Root
        open={selectedRecord !== null}
        onOpenChange={(open) => {
          if (!open) setInspectorRowIndex(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
          <Dialog.Content className="glass-surface-strong fixed top-0 right-0 z-50 h-full w-full max-w-xl overflow-y-auto border-l border-[var(--border-strong)] p-6 space-y-5">
            {selectedRecord && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusBadge category={selectedRecord.category} />
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        Row #{selectedRecord.rowIndex + 1} · {selectedRecord.identifierType} ·{' '}
                        {selectedRecord.mode}
                      </span>
                    </div>
                    <Dialog.Title className="break-all font-mono text-lg font-semibold">
                      {selectedRecord.originalInput || '(blank)'}
                    </Dialog.Title>
                    {selectedRecord.normalizedInput !== selectedRecord.originalInput && (
                      <p className="font-mono text-xs text-[var(--text-muted)]">
                        Normalized: {selectedRecord.normalizedInput}
                      </p>
                    )}
                  </div>
                  <Dialog.Close asChild>
                    <button type="button" aria-label="Close inspector" className="btn-secondary !p-1.5">
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                {selectedRecord.errors.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-400">
                      Errors ({selectedRecord.errors.length})
                    </h3>
                    {selectedRecord.errors.map((err, i) => (
                      <div key={i} className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs space-y-1">
                        <div className="font-mono font-medium text-rose-300">{err.code}</div>
                        <p className="text-[var(--text-primary)]">{err.message}</p>
                        {err.suggestion && (
                          <p className="text-[var(--text-muted)]">{err.suggestion}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {selectedRecord.components.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Component Breakdown
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setExplorerSeed(selectedRecord.originalInput);
                          setInspectorRowIndex(null);
                          navigate('/explorer');
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline"
                      >
                        Open in Explorer <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="space-y-2">
                      {selectedRecord.components.map((comp) => (
                        <div
                          key={comp.key}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]/70 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">{comp.label}</span>
                            <span
                              className={`font-mono px-2 py-0.5 rounded ${
                                comp.isValid
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-rose-500/15 text-rose-300'
                              }`}
                            >
                              {comp.rawValue || '∅'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[var(--text-secondary)]">
                            <span>{comp.decodedLabel ?? 'Not decoded'}</span>
                            <span className="font-mono text-[10px] text-[var(--text-muted)]">
                              {comp.verificationStatus}
                            </span>
                          </div>
                          {comp.notes && <p className="text-[var(--text-muted)]">{comp.notes}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedRecord.nicAssessment.status !== 'not_applicable' && (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]/60 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Historical NIC Assessment</span>
                      <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 font-mono text-[10px] capitalize">
                        {selectedRecord.nicAssessment.status}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      {selectedRecord.nicAssessment.explanation}
                    </p>
                    {selectedRecord.nicAssessment.matches.map((m, i) => (
                      <div key={i} className="rounded-lg border border-[var(--border-subtle)] p-2 space-y-0.5">
                        <div className="flex items-center justify-between font-mono">
                          <span>
                            {m.edition} · {m.code} ({m.hierarchyLevel})
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">{m.matchType}</span>
                        </div>
                        <p className="text-[var(--text-secondary)]">{m.description}</p>
                      </div>
                    ))}
                  </div>
                )}

                {selectedRecord.warnings.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                      Warnings ({selectedRecord.warnings.length})
                    </h3>
                    {selectedRecord.warnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <div>
                          <div className="font-mono font-medium">{w.code}</div>
                          <p className="text-[var(--text-secondary)]">{w.message}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
