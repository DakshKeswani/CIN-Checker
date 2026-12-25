# CIN & LLPIN Validator

A local-first, browser-based structural validator, component decoder, historical NIC interpreter, and batch export tool for Indian Corporate Identification Numbers (CIN) and Limited Liability Partnership Identification Numbers (LLPIN).

> **Important:** This is a **structural validation and interpretation tool**. It does **not** perform or claim live MCA registry verification. All processing executes 100% locally in your browser.

## Features

- **Single & Bulk Validation:** Paste text or upload CSV, XLSX, or XLS files (up to 50,000 records).
- **Strict & Lenient Modes:** Strict requires canonical uppercase formatting with no surrounding whitespace; Lenient trims surrounding whitespace and uppercases letters without altering internal separators.
- **Component-Level Diagnostics:** Multi-error reporting across all 6 CIN segments (`L/U`, 5-digit industry code, 2-letter jurisdiction token, 4-digit year, 3-letter classification, 6-digit ROC serial) and 3 LLPIN segments (`AAA`, `-`, `NNNN`).
- **Historical NIC Awareness:** Separate versioned datasets for NIC 1998, 2004, 2008, and 2025 (including MoSPI's 6-digit structure vs. CIN's 5-digit embedded code), emitting `resolved`, `ambiguous`, `unverified`, or `no_match`.
- **Jurisdiction vs. ROC Separation:** Maintains distinct datasets for CIN jurisdiction tokens, States/UTs (28+8), ROC offices, and their 1:N relationships.
- **Traceable Exports:** CSV (with formula-injection protection) and 4-sheet XLSX (`Overview`, `Results`, `Errors & Warnings`, `Methodology & Sources`) across `all`, `filtered`, `valid`, and `invalid` scopes.
- **Local Persistence:** Single active batch persisted via Dexie 4 (IndexedDB) with chunked checkpoints, cancellation, and storage-quota handling.

## Development

```bash
pnpm install
pnpm dev
```

## Scripts

- `pnpm dev` — Start local Vite dev server
- `pnpm typecheck` — Run TypeScript 7 type checking
- `pnpm test` — Run Vitest unit & dataset integrity tests
- `pnpm build` — Typecheck and build production bundle to `dist/`
- `pnpm manifest` — Regenerate `reference-data/manifest.json` SHA-256 hashes

## Known Limitations & Open Research

- Full official MoSPI NIC 1998/2004/2008/2025 codebooks are not yet ingested; curated baseline subsets are bundled and explicitly marked.
- District-to-ROC splits within multi-ROC states (e.g., MH, TN) cannot be inferred from a CIN alone.
- Edge classification codes (`GAP`, `FLC`) and Ladakh CIN token (`LA`) remain marked `unverified` pending primary MCA circular confirmation.
- SheetJS Community Edition `0.20.3` is vendored locally at `vendor/sheetjs/xlsx-0.20.3.tgz` with its SHA-256 checksum recorded.
