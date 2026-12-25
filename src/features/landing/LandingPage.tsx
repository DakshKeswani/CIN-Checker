import { Link } from 'react-router';
import { ArrowRight, FileSpreadsheet, History, Lock, Layers } from 'lucide-react';
import { AmbientPrismScene } from '@/components/scene/AmbientPrismScene';
import { useResolvedIsLight } from '@/app/AppShell';

export function LandingPage() {
  const isLight = useResolvedIsLight();

  return (
    <div className="space-y-20 py-4 sm:py-10">
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-accent)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            100% browser-local · Up to 50,000 identifiers
          </div>

          <h1 className="text-4xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-6xl lg:leading-[1.08]">
            Know your identifiers. Understand what they encode.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            Validate, decode, and inspect Indian Corporate Identification Numbers (CIN) and LLPINs
            with component-level error diagnostics, historical NIC awareness, and traceable
            CSV/XLSX exports — without uploading a single record.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/input" className="btn-primary text-sm sm:text-base px-6 py-3">
              Start Validation
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a href="#how-it-works" className="btn-secondary text-sm sm:text-base px-5 py-3">
              How It Works
            </a>
            <Link to="/methodology" className="btn-secondary text-sm sm:text-base px-5 py-3">
              Methodology
            </Link>
          </div>
        </div>

        <div className="relative h-72 sm:h-96 lg:col-span-5">
          <AmbientPrismScene variant="hero" isLight={isLight} className="h-full w-full" />
        </div>
      </section>

      <section id="how-it-works" className="space-y-6 pt-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Transparent structural validation with explicit uncertainty where authoritative data ends.
            </p>
          </div>
          <Link to="/explorer" className="text-sm font-medium text-[var(--accent)] hover:underline">
            Open Identifier Explorer →
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="glass-surface rounded-2xl p-6 space-y-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="font-semibold">Component-level precision</h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Reports every invalid segment across 21-character CINs and 8-character LLPINs
              (<code className="font-mono text-xs">AAA-NNNN</code>), separating warnings from primary status.
            </p>
          </div>

          <div className="glass-surface rounded-2xl p-6 space-y-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <History className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="font-semibold">Time-aware NIC context</h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Separates NIC 1998, 2004, 2008, and 2025 datasets, flagging ambiguous or unverified
              mappings honestly instead of inventing meanings.
            </p>
          </div>

          <div className="glass-surface rounded-2xl p-6 space-y-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="font-semibold">50,000-row bulk workflow</h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Import CSV, XLSX, or XLS locally via Web Workers, map columns, preserve duplicates,
              and export 4-sheet traceable workbooks.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
