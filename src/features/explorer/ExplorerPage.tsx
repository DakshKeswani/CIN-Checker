import { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { validateOne } from '@/domain/validation/engine';
import { LLPIN_RULES } from '@/domain/reference/loader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useUiStore } from '@/store/uiStore';
import type { ValidationMode } from '@/domain/types';

const EXAMPLES = [
  'U74999AN1988SGC000028',
  'L17110MH1973PLC019786',
  'ABC-1733',
  'ABC1733',
];

export function ExplorerPage() {
  const seed = useUiStore((s) => s.explorerSeed);
  const [input, setInput] = useState(seed);
  const [mode, setMode] = useState<ValidationMode>('strict');
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const result = useMemo(() => validateOne(input, 0, mode), [input, mode]);
  const activeComponent =
    result.components.find((c) => c.key === activeKey) ?? result.components[0] ?? null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Identifier Explorer</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Inspect the exact segment structure of any CIN or LLPIN interactively.
        </p>
      </div>

      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Enter a CIN or LLPIN…"
            spellCheck={false}
            aria-label="Identifier to explore"
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-4 py-3 font-mono text-base focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1">
            {(['strict', 'lenient'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium capitalize ${
                  mode === m ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">Try example:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setInput(ex)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1 font-mono hover:border-[var(--accent)]"
            >
              {ex}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <StatusBadge category={result.category} />
          <span className="font-mono text-xs text-[var(--text-muted)]">
            Detected: {result.identifierType} · Length: {result.normalizedInput.length} chars
          </span>
        </div>

        {/* Segmented visual */}
        {result.components.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {result.components.map((comp) => {
              const selected = activeComponent?.key === comp.key;
              return (
                <button
                  key={comp.key}
                  type="button"
                  onClick={() => setActiveKey(comp.key)}
                  className={`flex flex-col items-start rounded-xl border px-4 py-3 text-left transition-all ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : comp.isValid
                        ? 'border-[var(--status-valid-border)] bg-[var(--status-valid-bg)]'
                        : 'border-[var(--status-invalid-border)] bg-[var(--status-invalid-bg)]'
                  }`}
                >
                  <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    {comp.label}
                  </span>
                  <span className="mt-1 font-mono text-xl font-semibold tracking-wider">
                    {comp.rawValue || '∅'}
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                    Pos {comp.startIndex + 1}–{comp.endIndex}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Selected Component Detail */}
        {activeComponent && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]/70 p-4 space-y-1.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{activeComponent.label}</h2>
              <span className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                Verification: {activeComponent.verificationStatus}
              </span>
            </div>
            <p className="text-[var(--text-secondary)]">
              {activeComponent.decodedLabel ?? 'No verified decoding available for this value.'}
            </p>
            {activeComponent.notes && (
              <p className="text-xs text-[var(--text-muted)]">{activeComponent.notes}</p>
            )}
          </div>
        )}

        {result.identifierType === 'LLPIN' && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-[var(--text-secondary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="space-y-1">
              <p className="font-medium text-amber-300">Attributes that cannot be decoded from an LLPIN:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {LLPIN_RULES.undecodableAttributes.map((attr) => (
                  <li key={attr}>{attr}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
