import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { AmbientPrismScene } from '@/components/scene/AmbientPrismScene';
import { useResolvedIsLight } from '@/app/AppShell';
import { useUiStore } from '@/store/uiStore';
import { workerClient } from '@/workers/client';

const STAGE_LABELS: Record<string, string> = {
  ingesting: 'Reading input records',
  validating: 'Validating structure & decoding components',
  indexing_duplicates: 'Detecting duplicate identifiers',
  persisting: 'Saving checkpoints to browser storage',
  completed: 'Validation complete',
  cancelled: 'Validation cancelled',
  error: 'Processing error',
};

export function ProcessingPage() {
  const navigate = useNavigate();
  const isLight = useResolvedIsLight();
  const processing = useUiStore((s) => s.processing);
  const setProcessing = useUiStore((s) => s.setProcessing);

  useEffect(() => {
    const unsub = workerClient.subscribe((event) => {
      if (event.type === 'BATCH_PROGRESS') {
        setProcessing({
          stage: event.stage,
          processedRows: event.processedRows,
          totalRows: event.totalRows,
          percent: event.percent,
          etaSeconds: event.etaSeconds,
          counts: event.counts,
        });
      } else if (event.type === 'BATCH_COMPLETE') {
        setProcessing({
          active: false,
          stage: 'completed',
          processedRows: event.summary.totalRows,
          totalRows: event.summary.totalRows,
          percent: 100,
          etaSeconds: 0,
          counts: event.summary.counts,
        });
        setTimeout(() => navigate('/results'), 350);
      } else if (event.type === 'BATCH_CANCELLED') {
        setProcessing({
          active: false,
          stage: 'cancelled',
          processedRows: event.processedRows,
        });
      } else if (event.type === 'WORKER_ERROR') {
        setProcessing({
          active: false,
          stage: 'error',
          errorMessage: event.message,
        });
      }
    });
    return unsub;
  }, [navigate, setProcessing]);

  const handleCancel = () => {
    if (processing.requestId) {
      workerClient.cancel(processing.requestId);
    }
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center justify-center py-6 text-center space-y-6">
      <div className="h-64 w-64 sm:h-72 sm:w-72">
        <AmbientPrismScene
          variant="processing"
          progress={processing.percent}
          isLight={isLight}
          className="h-full w-full"
        />
      </div>

      <div className="space-y-2">
        <p className="font-mono text-4xl font-semibold tracking-tight text-[var(--accent)]">
          {Math.round(processing.percent)}%
        </p>
        <h1 className="text-xl font-semibold">
          {STAGE_LABELS[processing.stage] ?? 'Processing batch…'}
        </h1>
        <p className="font-mono text-sm text-[var(--text-secondary)]">
          {processing.processedRows.toLocaleString()} / {processing.totalRows.toLocaleString()} records
          {processing.etaSeconds !== null && processing.active && processing.etaSeconds > 0
            ? ` · ~${processing.etaSeconds}s remaining`
            : ''}
        </p>
      </div>

      <div className="w-full max-w-md overflow-hidden rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] h-2.5">
        <div
          className="h-full bg-gradient-to-r from-[var(--accent)] to-[var(--color-cobalt-300)] transition-all duration-200"
          style={{ width: `${Math.min(100, Math.max(0, processing.percent))}%` }}
          role="progressbar"
          aria-valuenow={Math.round(processing.percent)}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>

      <div className="grid w-full max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-surface rounded-xl p-3">
          <div className="text-[11px] text-[var(--text-muted)]">Valid</div>
          <div className="font-mono text-lg font-semibold text-[var(--status-valid)]">
            {processing.counts.valid.toLocaleString()}
          </div>
        </div>
        <div className="glass-surface rounded-xl p-3">
          <div className="text-[11px] text-[var(--text-muted)]">Invalid</div>
          <div className="font-mono text-lg font-semibold text-[var(--status-invalid)]">
            {processing.counts.invalid.toLocaleString()}
          </div>
        </div>
        <div className="glass-surface rounded-xl p-3">
          <div className="text-[11px] text-[var(--text-muted)]">Incomplete</div>
          <div className="font-mono text-lg font-semibold text-[var(--status-incomplete)]">
            {processing.counts.incomplete.toLocaleString()}
          </div>
        </div>
        <div className="glass-surface rounded-xl p-3">
          <div className="text-[11px] text-[var(--text-muted)]">Unrecognised</div>
          <div className="font-mono text-lg font-semibold text-[var(--status-unrecognised)]">
            {processing.counts.unrecognised.toLocaleString()}
          </div>
        </div>
      </div>

      {processing.errorMessage && (
        <div role="alert" className="glass-surface flex items-center gap-2 rounded-xl border-rose-500/40 p-4 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {processing.errorMessage}
        </div>
      )}

      <div className="flex items-center gap-3 pt-2">
        {processing.active ? (
          <button type="button" onClick={handleCancel} className="btn-secondary">
            <XCircle className="h-4 w-4" aria-hidden="true" />
            Cancel Processing
          </button>
        ) : processing.stage === 'completed' ? (
          <button type="button" onClick={() => navigate('/results')} className="btn-primary">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Open Results
          </button>
        ) : (
          <button type="button" onClick={() => navigate('/input')} className="btn-secondary">
            Return to Input
          </button>
        )}
      </div>
    </div>
  );
}
