import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, ArrowRight, FileUp, ShieldAlert, Trash2, UploadCloud } from 'lucide-react';
import { clearCurrentBatch, getBatchMeta } from '@/data/db';
import { detectFileType } from '@/domain/import/fileParser';
import { MAX_BATCH_SIZE, type BatchMetaRecord } from '@/domain/types';
import { useUiStore } from '@/store/uiStore';
import { workerClient } from '@/workers/client';

const SAMPLE_BATCH = [
  'U74999AN1988SGC000028',
  'L17110MH1973PLC019786',
  'ABC-1733',
  'ABC1733',
  'u72200ka2004ptc033456',
  'U74999AN1988SGC000028',
  'F01234',
  'INVALID-SAMPLE',
  '',
].join('\n');

export function InputPage() {
  const navigate = useNavigate();
  const pasteDraft = useUiStore((s) => s.pasteDraft);
  const setPasteDraft = useUiStore((s) => s.setPasteDraft);
  const validationMode = useUiStore((s) => s.validationMode);
  const setValidationMode = useUiStore((s) => s.setValidationMode);
  const setPendingImport = useUiStore((s) => s.setPendingImport);
  const setProcessing = useUiStore((s) => s.setProcessing);
  const resetFilterSpec = useUiStore((s) => s.resetFilterSpec);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [existingBatch, setExistingBatch] = useState<BatchMetaRecord | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<'paste' | 'file' | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    getBatchMeta().then((meta) => {
      if (meta) setExistingBatch(meta);
    });
  }, []);

  const lines = useMemo(() => {
    if (!pasteDraft) return [];
    return pasteDraft.split(/\r?\n/);
  }, [pasteDraft]);

  const nonEmptyCount = useMemo(() => lines.filter((l) => l.trim().length > 0).length, [lines]);
  const exceedsLimit = lines.length > MAX_BATCH_SIZE;

  const inspectFile = (file: File) => {
    const fileType = detectFileType(file.name);
    if (!fileType) {
      setError('Unsupported file type. Please upload a .csv, .xlsx, or .xls file.');
      return;
    }
    setError(null);
    setInspecting(true);
    const reqId = workerClient.nextRequestId();
    const unsubscribe = workerClient.subscribe((event) => {
      if (event.requestId !== reqId) return;
      unsubscribe();
      setInspecting(false);
      if (event.type === 'FILE_INSPECTED') {
        const best = event.payload.suggestions[0]?.columnIndex ?? 0;
        setPendingImport({
          file,
          inspection: event.payload,
          selectedSheet: event.payload.activeSheet,
          selectedColumn: best,
          hasHeader: true,
          blankRowPolicy: 'preserve',
        });
        navigate('/import');
      } else if (event.type === 'WORKER_ERROR') {
        setError(event.message);
      }
    });
    workerClient.send({ type: 'INSPECT_FILE', requestId: reqId, file });
  };

  const startPasteBatch = () => {
    const batchId = crypto.randomUUID();
    const reqId = workerClient.nextRequestId();
    resetFilterSpec();
    setProcessing({
      active: true,
      requestId: reqId,
      stage: 'ingesting',
      processedRows: 0,
      totalRows: lines.length,
      percent: 0,
      etaSeconds: null,
      errorMessage: null,
      counts: { valid: 0, invalid: 0, incomplete: 0, unrecognised: 0, withWarnings: 0, duplicates: 0 },
    });
    workerClient.send({
      type: 'START_BATCH',
      requestId: reqId,
      batchId,
      sourceType: 'paste',
      mode: validationMode,
      blankRowPolicy: 'preserve',
      rawLines: lines,
    });
    navigate('/processing');
  };

  const handleContinuePaste = () => {
    if (nonEmptyCount === 0) {
      setError('Paste at least one identifier or upload a spreadsheet.');
      return;
    }
    if (exceedsLimit) {
      setError(`Maximum batch size is ${MAX_BATCH_SIZE.toLocaleString()} records.`);
      return;
    }
    setError(null);
    if (existingBatch && existingBatch.totalRows > 0) {
      setPendingAction('paste');
      setConfirmOpen(true);
      return;
    }
    startPasteBatch();
  };

  const handleFileChosen = (file: File) => {
    if (existingBatch && existingBatch.totalRows > 0) {
      setSelectedFile(file);
      setPendingAction('file');
      setConfirmOpen(true);
      return;
    }
    inspectFile(file);
  };

  const confirmReplace = () => {
    setConfirmOpen(false);
    if (pendingAction === 'paste') {
      startPasteBatch();
    } else if (pendingAction === 'file' && selectedFile) {
      inspectFile(selectedFile);
    }
  };

  const handleDeleteExisting = async () => {
    await clearCurrentBatch();
    setExistingBatch(null);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Input Identifiers</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Paste one CIN or LLPIN per line, or drop a CSV, XLSX, or XLS file (max{' '}
            {MAX_BATCH_SIZE.toLocaleString()} records).
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Validation mode"
          className="glass-surface inline-flex rounded-xl p-1"
        >
          {(['strict', 'lenient'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={validationMode === mode}
              onClick={() => setValidationMode(mode)}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium capitalize transition-colors ${
                validationMode === mode
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {mode} Mode
            </button>
          ))}
        </div>
      </div>

      {existingBatch && (
        <div className="glass-surface flex flex-col gap-3 rounded-xl border-amber-500/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <p className="text-[var(--text-secondary)]">
              A previous batch ({existingBatch.totalRows.toLocaleString()} rows,{' '}
              <span className="capitalize">{existingBatch.status}</span>) is stored in your browser.
              Starting a new batch will replace it.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/results')}
              className="btn-secondary !py-1.5 text-xs"
            >
              View Results
            </button>
            <button
              type="button"
              onClick={handleDeleteExisting}
              className="btn-secondary !py-1.5 text-xs text-rose-400 hover:border-rose-500/40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete Batch
            </button>
          </div>
        </div>
      )}

      {/* Primary Focal Element: Large Identifier Input Card */}
      <div className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            {validationMode === 'strict'
              ? 'Strict: requires canonical uppercase formatting with no surrounding spaces.'
              : 'Lenient: trims surrounding whitespace and uppercases letters; never alters internal separators.'}
          </span>
          <button
            type="button"
            onClick={() => setPasteDraft(SAMPLE_BATCH)}
            className="font-medium text-[var(--accent)] hover:underline"
          >
            Load sample batch
          </button>
        </div>

        <div>
          <label htmlFor="identifier-textarea" className="sr-only">
            Paste CIN or LLPIN identifiers, one per line
          </label>
          <textarea
            id="identifier-textarea"
            value={pasteDraft}
            onChange={(e) => setPasteDraft(e.target.value)}
            placeholder={'U74999AN1988SGC000028\nL17110MH1973PLC019786\nABC-1733'}
            rows={10}
            spellCheck={false}
            className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4 font-mono text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 font-mono">
            <span className={exceedsLimit ? 'text-rose-400 font-semibold' : 'text-[var(--text-secondary)]'}>
              {lines.length.toLocaleString()} / {MAX_BATCH_SIZE.toLocaleString()} lines
            </span>
            <span className="text-[var(--text-muted)]">
              {nonEmptyCount.toLocaleString()} non-blank
            </span>
          </div>
          {pasteDraft && (
            <button
              type="button"
              onClick={() => setPasteDraft('')}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Clear input
            </button>
          )}
        </div>

        {/* File Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFileChosen(file);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-colors ${
            dragging
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-input)]/50'
          }`}
        >
          <UploadCloud className="mb-2 h-7 w-7 text-[var(--accent)]" aria-hidden="true" />
          <p className="text-sm font-medium">
            {inspecting ? 'Inspecting spreadsheet in worker…' : 'Or upload a CSV, XLSX, or XLS file'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Files are parsed locally in your browser. Formulas and macros are never executed.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,.txt"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileChosen(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={inspecting}
            onClick={() => fileInputRef.current?.click()}
            className="btn-secondary mt-3 text-xs"
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            Choose File
          </button>
        </div>

        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={nonEmptyCount === 0 || exceedsLimit || inspecting}
            onClick={handleContinuePaste}
            className="btn-primary px-6 py-2.5"
          >
            Continue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <Dialog.Root open={confirmOpen} onOpenChange={setConfirmOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
          <Dialog.Content className="glass-surface-strong fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl p-6 space-y-4">
            <Dialog.Title className="text-lg font-semibold">Replace existing batch?</Dialog.Title>
            <Dialog.Description className="text-sm text-[var(--text-secondary)]">
              Starting a new validation run will permanently replace the currently stored batch of{' '}
              {existingBatch?.totalRows.toLocaleString()} records in this browser.
            </Dialog.Description>
            <div className="flex justify-end gap-2 pt-2">
              <Dialog.Close asChild>
                <button type="button" className="btn-secondary text-sm">
                  Cancel
                </button>
              </Dialog.Close>
              <button type="button" onClick={confirmReplace} className="btn-primary text-sm">
                Replace &amp; Continue
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
