> From: https://gemini.google.com/app/d823a28199933432?is_sa=1&is_sa=1&android-min-version=301356232&ios-min-version=322.0&campaign_id=bkws&utm_source=sem&utm_source=google&utm_medium=paid-media&utm_medium=cpc&utm_campaign=bkws&utm_campaign=2024enIN_gemfeb&pt=9008&mt=8&ct=p-growth-sem-bkws&gclsrc=aw.ds&gad_source=1&gad_campaignid=20357620749&gbraid=0AAAAApk5BhkLZ58lX_-6Pj3x1GRcLsyy2&gclid=CjwKCAjwxfjGBhAUEiwAKWPwDlg4wV64NQ9C93ZoFll4Beyc0HcC1NVDKPlDJTmDX-HtFA7oVOc7rBoCHboQAvD_BwE

# you asked

message time: 2026-12-24 13:23:01

Act as a Senior Frontend Engineer and UI/UX expert tasked with designing a professional-grade web tool for validating Corporate Identity Numbers (CIN) and Limited Liability Partnership Identification Numbers (LLPIN). Create a comprehensive technical proposal and UI specification for a single-page application which is ready to go live. The application must allow users to paste a bulk list of identifiers and receive structured validation results including: validity status with error explanations, entity type (Company vs. LLP), listing status, state of registration, year of incorporation, and company classification. response must include: 1. A detailed explanation of the CIN/LLPIN structure and the validation logic required to parse these strings. 2. A design system specification focusing on accessibility, typography, and responsive grid layouts suitable for professional users like CAs and lawyers. 3. A robust error-handling strategy for empty inputs, malformed strings, and large batch processing. 4. Clean, modular code architecture suggestions to ensure the tool is bug-free, performant, and requires zero user authentication. Focus on a 'first-time user' experience where the interface is intuitive without external documentation.

layout a plan for the above mentioned task and start building from bottom up i.e we'll start building things from strach 1st we'll decide the propsed solution then we'll decide the architecture and the backend part and then we'll decide the front end asthetics and easy navigation fonts,spacing layouts and dynamic/interactive layouts and finally test the whole website for any bugs or error which can occour as we have to make a industry ready project without any major bugs and hence testing is also important

---

# gemini response

Below is a complete technical proposal, UI/UX specification, and bottom-up build plan for a production-ready **CIN & LLPIN Bulk Validator** SPA designed for Chartered Accountants (CAs), Company Secretaries (CS), and corporate legal teams.

### Bottom-Up Build Roadmap
1. **Phase 1 — Domain Logic & Solution Spec:** Define exact CIN/LLPIN grammars, semantic rules, and structured output schema.
2. **Phase 2 — Core Engine & Architecture:** Build a zero-auth, client-side architecture (with optional Web Worker offloading) and strict error-handling pipeline.
3. **Phase 3 — Design System & UI/UX:** Design an accessible, high-density, first-time-user-friendly interface optimized for scanning tabular legal data.
4. **Phase 4 — Testing & QA:** Verify edge cases, batch performance, and accessibility before going live.
5. **Phase 5 — Interactive Build:** Implement the core parser first, wire the UI, and run the automated test suite.

---

## Phase 1: Proposed Solution — CIN & LLPIN Structure & Validation Logic

### 1.1 Corporate Identity Number (CIN) — 21 Characters
Every Indian company registered with the Ministry of Corporate Affairs (MCA) is assigned a 21-character alphanumeric string with no hyphens or spaces.

**Anatomy:** `L 17110 MH 1973 PLC 019786`

| Segment | Length | Position (0-indexed) | Valid Values / Rule | Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **Listing Status** | 1 | `0` | `L` or `U` | `L` = Listed, `U` = Unlisted |
| **Industry Code (NIC)** | 5 | `1–5` | `00000`–`99999` (digits) | National Industrial Classification (2004/2008) sector code |
| **State Code** | 2 | `6–7` | Official MCA 2-letter code | State/UT of registered office (e.g., `MH`, `DL`, `KA`, `RJ`, `GJ`) |
| **Incorporation Year** | 4 | `8–11` | `1857` to current year (`2026`) | Year of incorporation |
| **Company Class** | 3 | `12–14` | Recognized MCA code | e.g., `PTC` (Private), `PLC` (Public), `FTC` (Foreign), `GOI` (Govt. of India), `SGC` (State Govt.), `ULL` (Unlimited), `GAT` (Guarantee), `NPL` (Section 8/Non-Profit), `OPC` (One Person Company) |
| **Registration Number** | 6 | `15–20` | `000001`–`999999` (digits) | Sequential ROC registration number (zero-padded) |

**Base Regex (Syntax Check):**
```regex
^([LU])(\d{5})([A-Z]{2})(\d{4})([A-Z]{3})(\d{6})$
```

### 1.2 Limited Liability Partnership Identification Number (LLPIN) — 8 Characters
LLPs registered under the LLP Act, 2008 receive an alphanumeric code formatted with a hyphen.

**Anatomy:** `AAA-1234` (3 uppercase letters, hyphen, 4 digits)

| Segment | Length | Rule | Meaning |
| :--- | :--- | :--- | :--- |
| **Prefix** | 3 | `[A-Z]{3}` (typically `AA[A-Z]` or sequential series) | Series identifier issued sequentially by MCA |
| **Separator** | 1 | `-` (optional on raw input, normalized during parsing) | Standard display separator |
| **Serial** | 4 | `\d{4}` (`0001`–`9999`) | Sequential registration number |

**Base Regex (Syntax Check):**
```regex
^([A-Z]{3})-?(\d{4})$
```
*Note: Unlike CIN, LLPIN does not encode listing status, state, year, or industry classification in the string itself. Those fields should gracefully return `N/A (Not encoded in LLPIN)` in the results table rather than appearing blank or broken.*

### 1.3 Two-Stage Validation Pipeline (Syntax + Semantics)
To give users **actionable error explanations** instead of a generic "Invalid" flag, the parser runs in sequence:
1. **Normalization:** Trim whitespace, strip invisible Unicode/zero-width characters, remove accidental wrapping quotes, and convert to uppercase.
2. **Type Detection:**
   - Exact length `21` (alphanumeric) → route to CIN validator.
   - Length `7` or `8` (matches `[A-Z]{3}-?\d{4}`) → route to LLPIN validator.
   - Anything else → return `INVALID` with exact length mismatch guidance.
3. **Semantic Checks (for CIN):**
   - Check position `0` is `L` or `U`.
   - Check positions `6–7` against a maintained `MCA_STATE_CODES` lookup map (covering all 28 states and 8 UTs, plus historical codes like `AN`, `CH`, `DN`, `DD`, `LD`, `PY`, `JK`, `LA`, `UA`/`UR` if present in legacy filings).
   - Check `1857 <= year <= currentYear` (allowing `currentYear + 0` as upper bound).
   - Check `classification` against `COMPANY_CLASS_MAP`.
   - Check `registrationNumber !== '000000'`.
4. **Structured Output Contract:**
```ts
export interface ValidationResult {
  rawInput: string;
  normalized: string;
  isValid: boolean;
  entityType: 'Company' | 'LLP' | 'Unknown';
  listingStatus: 'Listed' | 'Unlisted' | 'N/A';
  state: string;          // e.g., "Maharashtra (MH)" or "N/A"
  incorporationYear: number | null;
  classification: string; // e.g., "Private Limited (PTC)" or "Limited Liability Partnership"
  industryCode: string | null;
  errors: ValidationError[]; // Structured list of { field, code, message }
}
```

---

## Phase 2: Architecture, Core Engine & Error-Handling Strategy

### 2.1 Zero-Auth, 100% Client-Side Architecture
Because CAs and lawyers routinely paste confidential client lists, **running all parsing locally in the browser** is the strongest architectural choice:
- **Zero Auth & Zero Server Risk:** Data never leaves the user's device, eliminating compliance overhead and login friction.
- **Instant Performance:** No network round-trips; parsing 1,000 strings takes a few milliseconds on modern hardware.
- **Stack Recommendation:** **React + TypeScript + Vite + Tailwind CSS**, using **Web Workers** for very large batches so the main UI thread never freezes.

### 2.2 Modular Code Architecture
Keep pure business logic completely decoupled from UI components:
```text
src/
├── core/                      # Pure TypeScript (zero React dependencies)
│   ├── constants.ts           # MCA_STATE_CODES, COMPANY_CLASS_MAP, NIC_DIVISIONS
│   ├── normalizer.ts          # Delimiter splitting, deduping, Unicode stripping
│   ├── cinValidator.ts        # Syntax + semantic rules for 21-char CIN
│   ├── llpinValidator.ts      # Syntax + semantic rules for LLPIN
│   └── validateBatch.ts       # Orchestrator returning summary stats + results
├── workers/
│   └── validator.worker.ts    # Offloads parsing when batch size > 1,000 rows
├── hooks/
│   ├── useBatchValidator.ts   # Manages debouncing, worker lifecycle, progress state
│   └── useTableFilters.ts     # Filtering (All/Valid/Invalid/Company/LLP) + search
├── components/
│   ├── InputPanel.tsx         # Bulk textarea, sample loader, drag-and-drop CSV/TXT
│   ├── SummaryKPIBar.tsx      # Total, Valid, Invalid, Companies, LLPs counters
│   ├── ResultsTable.tsx       # Virtualized table (@tanstack/react-virtual) + export
│   └── RowDetailDrawer.tsx    # Expandable error breakdown & visual string anatomy
├── utils/
│   └── exportCsv.ts           # Safe CSV/TSV download with formula-injection protection
└── App.tsx
```

### 2.3 Robust Error-Handling Strategy
| Scenario | Handling Strategy |
| :--- | :--- |
| **Empty or whitespace-only input** | Keep "Validate" CTA softly disabled (or show an inline non-alarming hint: *"Paste one or more CINs/LLPINs, or load sample data."*). Never throw an alert or red error state on initial load. |
| **Mixed delimiters & messy copy-paste** | Split on any combination of newlines (`\n`, `\r\n`), commas, semicolons, tabs, or spaces. Silently strip invisible BOM/zero-width spaces (`\u200B-\u200D\uFEFF`) commonly introduced by Excel/WhatsApp pastes. |
| **Duplicate entries** | Detect duplicates via a `Set`, offer a single toggle (**"Deduplicate automatically"** — on by default with a pill showing *"3 duplicates removed"*). |
| **Malformed strings** | Never crash the batch. Return the exact character position and fix hint (e.g., *"Expected 21 characters for CIN, received 20 — check the 6-digit registration number"* or *"Unknown state code 'XX' at positions 7–8"*). |
| **Large batch processing (5,000–50,000+ rows)** | Automatically switch to the **Web Worker** above 1,000 rows, show a subtle progress bar, and use **list virtualization** (`@tanstack/react-virtual`) in the results table so only visible rows are mounted in the DOM. Enforce a soft cap (e.g., 50,000 rows) with a clear notice to prevent browser tab OOM crashes. |
| **CSV export safety** | Prefix cells starting with `=`, `+`, `-`, or `@` with a single quote (`'`) to prevent spreadsheet formula injection when opened in Excel. |

---

## Phase 3: Design System Specification & Frontend UX

Professional financial/legal users prefer **calm, high-density clarity** over flashy gradients or marketing fluff.

### 3.1 Color Palette (WCAG AA/AAA Contrast)
- **Canvas Background:** `#F8FAFC` (Slate 50) — reduces glare during long audit sessions.
- **Surface / Cards / Table:** `#FFFFFF` with `1px solid #E2E8F0` (Slate 200) hairline borders.
- **Primary Text:** `#0F172A` (Slate 900) | **Secondary Text:** `#475569` (Slate 600).
- **Primary Accent (Actions & Focus Rings):** `#1D4ED8` (Royal Blue 700) — hover `#1E40AF`.
- **Semantic Status Colors (Soft background + high-contrast text/icon):**
  - **Valid:** Text `#065F46`, Bg `#ECFDF5`, Border `#A7F3D0`
  - **Invalid:** Text `#991B1B`, Bg `#FEF2F2`, Border `#FECACA`
  - **Company Badge:** Text `#1E40AF`, Bg `#EFF6FF`
  - **LLP Badge:** Text `#5B21B6`, Bg `#F5F3FF`
- *Accessibility rule:* Never rely on color alone—pair every status color with a crisp icon (`CheckCircle`, `XCircle`) and a text label (`Valid`, `Invalid`).

### 3.2 Typography & Spacing
- **UI Font:** `Inter` (fallback: `system-ui, -apple-system, sans-serif`).
- **Identifier Font:** `JetBrains Mono` (fallback: `ui-monospace, monospace`) with `font-variant-numeric: tabular-nums` so CIN/LLPIN segments visually line up across rows for instant scanning.
- **Scale:**
  - Page Title: `20px / 600` (compact header so data sits above the fold)
  - Section Labels / Table Headers: `12px / 600`, uppercase, `0.04em` tracking
  - Table Body: `13px / 400` (comfortable density)
  - Spacing Grid: Strict `4px / 8px` scale (`gap-2`, `gap-4`, `p-6`).

### 3.3 Responsive Grid Layout
- **Desktop (`≥ 1024px`):** Clean 2-tier layout (or optional collapsible left input rail):
  - **Sticky Minimal Header (56px):** Tool title, privacy badge (*"Runs 100% locally in your browser"*), and quick **Format Guide** drawer toggle.
  - **Top Input Zone:** Multi-line monospace textarea, drag-and-drop `.csv`/`.txt` support, live detected-count badge, **"Load Sample Data"** button, and primary **"Validate"** button.
  - **KPI Summary Strip:** 4–5 clickable metric cards (`Total`, `Valid`, `Invalid`, `Companies`, `LLPs`) that double as table filters.
  - **Results Data Table:** Sticky headers, sortable columns, inline error pills, row-click expandable anatomy view, and **"Export CSV"** / **"Copy Valid"** actions.
- **Tablet & Mobile (`< 1024px`):** Single-column stacked layout; KPI cards wrap into a 2×2 grid; results table switches cleanly to compact **card rows** so users never have to pinch-zoom or awkwardly scroll wide tables horizontally.

### 3.4 Zero-Doc "First-Time User" Experience
- **Immediate Affordance:** Inside the empty textarea placeholder, show one valid CIN and one valid LLPIN example.
- **One-Click Sample Data:** Include a *"Try with 8 sample IDs (valid + invalid)"* button so first-time users immediately see how the tool works without hunting for test strings.
- **Visual String Anatomy (on Row Expand):** When a user clicks any row, color-code the 6 segments of the CIN (e.g., `[L]` `[17110]` `[MH]` `[1973]` `[PLC]` `[019786]`) with exact inline labels—highlighting the exact failing segment in red if invalid.

---

## Phase 4: Industry-Ready Testing & QA Strategy

1. **Unit Tests (Vitest):**
   - Valid CINs across listed/unlisted, multiple states, edge years (`1857`, `2026`), and every supported classification (`PTC`, `PLC`, `OPC`, `NPL`, `FTC`, `GOI`, `SGC`, `ULL`).
   - Valid LLPINs with and without hyphens, lowercase inputs, and leading/trailing spaces.
   - Invalid cases: length 20/22, invalid prefix (`X`), bad state code (`XX`), future year (`2029`), `000000` serial, unknown class code (`ZZZ`), special characters, and zero-width Unicode spaces.
2. **Integration & Component Tests (React Testing Library):**
   - Empty submit behavior, deduplication toggle, filter pill interactions, search highlighting, and CSV export generation.
3. **End-to-End & Performance Tests (Playwright):**
   - Paste 10,000 mixed rows and verify the Web Worker finishes without blocking scroll or input events (targeting smooth 60fps interaction and < 500ms parse time on standard hardware).
   - Verify mobile responsive card view at `375px` width.
4. **Accessibility Audit (`axe-core`):**
   - Full keyboard tab navigation (`Ctrl/Cmd + Enter` to validate from textarea, `Escape` to close drawer).
   - Screen-reader `aria-live="polite"` announcement when validation completes (e.g., *"Validated 24 identifiers: 20 valid, 4 invalid."*).

---

If you'd like to start executing **Phase 5 (bottom-up)** right away, tell me whether you want to:
1. Build the pure TypeScript validation engine (`cinValidator.ts`, `llpinValidator.ts`, `constants.ts`) + unit tests first, **or**
2. Launch a working interactive single-page prototype right here so you can test pasting bulk CINs/LLPINs immediately.

---

# you asked

message time: 2026-12-25 13:44:31

okay so use the filsure website for getting inspired for the color pallet, text/fonts, spacing and grids, here is the website link https://www.filesure.in/

Also make sure to make the front end creative and professional at the same time what we can do is add some 3D elements in it and also make the website interactive and not basic while maintaing the security of the website

---

# gemini response

To keep a **FileSure-inspired** CIN & LLPIN Bulk Validator both visually distinctive and safe for Chartered Accountants (CAs) and legal teams, the frontend should pair a calm, compliance-first light palette with **low-cost, sandboxed 3D accents**—never letting WebGL or client-side interactivity compromise confidential client data.

> Note on `filesure.in` inspection: Direct browsing of `[https://www.filesure.in/](https://www.filesure.in/)` returned an extended opt-out response, so the exact live CSS tokens could not be read automatically. Below is a **compliance-grade design system modeled for Indian corporate-filing tools** (deep navy/slate authority, crisp white surfaces, restrained blue/emerald accents, and tabular monospaced IDs) that you can tune to FileSure's exact brand hexes during the styling pass.

![Restrained 3D glass accent concept](https://images.stockcake.com/public/7/5/2/7527be1f-428a-42e6-8409-9c2902d73526_large/glass-web-interface-stockcake.jpg)

[Restrained 3D glass accent concept](https://stockcake.com/i/glass-web-interface_3696560_1749187)

---

## Step 1: Proposed Solution (FileSure-Inspired + 3D + Security)

- **Core workflow:** Client-side bulk CIN (21-char) and LLPIN (8-char) validation with instant segment anatomy, entity/state/year/class decoding, filtering, deduplication, and safe CSV export.
- **Creative 3D layer (non-intrusive):** A lightweight **3D Entity Anatomy Prism** (CSS 3D transforms or a lazy-loaded Three.js/React Three Fiber canvas) that visualizes CIN/LLPIN segments in the inspector drawer and subtly reacts to hover/focus—hidden or paused automatically when `prefers-reduced-motion` is enabled or when batch size exceeds 1,000 rows.
- **Security-first posture:** Zero authentication, zero third-party analytics on pasted identifiers, strict Content Security Policy (CSP), no `dangerouslySetInnerHTML`, and formula-injection-safe CSV exports.

---

## Step 2: Architecture & Backend / Edge Boundary

1. **Zero-Backend Default (Recommended for Client Lists):**
   - Keep parsing, normalization, and validation inside pure TypeScript modules (`src/core/*`) and a **Web Worker** (`validator.worker.ts`).
   - Pasted CIN/LLPIN batches never leave the browser memory space.
2. **Optional Stateless Edge API (Only if Live MCA Enrichment Is Added Later):**
   - If you later add official registry lookups, route them through a short-lived serverless proxy with rate limiting, origin allowlisting, and **no logging of raw CIN/LLPIN payloads**.
   - Never expose third-party API keys in Vite client bundles (`VITE_` env vars are public).
3. **Hardened Delivery Headers (Static Hosting):**
   - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self';`
   - `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Permissions-Policy` disabling camera/microphone/geolocation.

---

## Step 3: Frontend Aesthetics, Typography, Grids & 3D Motion

### Color Palette (Compliance Authority + Semantic Clarity)
| Role | Token | Value | Usage |
| :--- | :--- | :--- | :--- |
| Canvas | `--bg-canvas` | `#F6F8FB` | Low-glare workspace backdrop |
| Surface | `--bg-surface` | `#FFFFFF` | Cards, sticky table shell, drawers |
| Primary Brand | `--brand-navy` | `#0F2942` | Header accents, 3D prism core, primary headings |
| Interactive | `--brand-blue` | `#1D4ED8` | Focus rings, primary CTA, active filter tabs |
| Valid State | `--status-valid` | `#065F46` / `#ECFDF5` | Verified syntax & semantic checks |
| Invalid State | `--status-error` | `#991B1B` / `#FEF2F2` | Malformed segments & mismatch hints |

### Fonts, Spacing & Interactive Layout
- **Fonts:** `Plus Jakarta Sans` or `Inter` for UI copy; `JetBrains Mono` (`font-variant-numeric: tabular-nums`) for CIN/LLPIN strings and counts.
- **Spacing & Grid:** 4px base unit; `1280px–1440px` desktop container with a `12-column` grid (`8` cols bulk input + controls, `4` cols live batch telemetry & 3D segment preview); collapses to a single column on mobile.
- **Interactive & 3D Details:**
  - **Hover-to-Inspect Segments:** Hovering `MH` or `PTC` in the results table highlights the matching 3D facet in the inspector and shows its MCA rule.
  - **Keyboard Shortcuts:** `Ctrl/Cmd + Enter` to validate, `/` to focus table search, `Esc` to close the inspector.
  - **Persistence Guard:** `sessionStorage` only for UI filter preferences (never auto-saving raw client ID lists across tabs).

---

## Step 4: Testing & Bug Prevention Checklist

- **Parser & Edge Cases:** Empty input, BOM/zero-width Unicode characters, mixed `,` / `;` / `\t` / newline delimiters, duplicate removal toggle, lowercase/hyphenated LLPINs, future incorporation years, and `000000` serials.
- **3D & Performance:** Test 10,000-row pastes to verify Web Worker non-blocking UI, WebGL context-loss fallback (`webglcontextlost` → 2D SVG anatomy), and zero memory leaks on unmount.
- **Security & A11y:** Verify CSV cells starting with `=`, `+`, `-`, `@` are escaped; confirm `axe-core` zero critical violations, keyboard focus traps, and `aria-live` result summaries.

<FollowUp label="Want me to draft the starter CSP config and 3D anatomy component?" query="Draft the hardened Vite CSP headers, Web Worker batch validator, and a reduced-motion-safe 3D segment inspector component for the CIN and LLPIN validator."/>

<ElicitationsGroup message="Next bottom-up steps you can take:">
  <Elicitation label="Build pure TypeScript CIN and LLPIN validators" query="Write clean, comment-free TypeScript modules for CIN and LLPIN normalization, validation, and Vitest unit tests."/>
  <Elicitation label="Create Tailwind v4 theme tokens from this palette" query="Generate CSS custom properties and Tailwind v4 theme tokens for the FileSure-inspired compliance palette and tabular typography."/>
  <Elicitation label="Add WebGL fallback and CSV security tests" query="Write Playwright and unit tests covering WebGL context loss, 10,000-row worker throughput, and CSV formula injection protection."/>
</ElicitationsGroup>

---

# you asked

message time: 2026-12-25 13:55:46

okay great now draft a prompt that i can give to Antigravity so that i can start building the project make sure to describe everything in detail and don't skip any part and the local on web processing and security is also to be looked after without compromising the UI/UX of the website
the prompt should follow the following structure:
Role, Task, Context, Constraints, Examples, and Output Format into clear, separated sections

---

# gemini response

Here is a complete, copy-paste-ready prompt structured specifically for **Antigravity** using the **Role, Task, Context, Constraints, Examples, and Output Format** framework. It incorporates the FileSure-inspired compliance aesthetic, the restrained 3D segment inspector, strict local-only client-side security, and bottom-up modular engineering.

---

```markdown
# Role
Act as a Principal Frontend Engineer, UI/UX Architect, and Application Security Specialist. You specialize in building high-trust, high-density compliance web applications for Chartered Accountants (CAs), Company Secretaries (CS), and corporate legal teams in India, with deep expertise in React, TypeScript, Vite, Web Workers, CSS/WebGL 3D micro-interactions, WCAG AA accessibility, and zero-trust client-side security.

# Task
Design and build a production-ready, single-page web application (SPA) for **Bulk Indian CIN (Corporate Identity Number) and LLPIN (Limited Liability Partnership Identification Number) Validation**—built bottom-up from pure domain logic to a polished, interactive, FileSure-inspired UI with restrained 3D accents.

Deliver the application in this exact bottom-up sequence:
1. **Core Validation Engine (Pure TypeScript, zero UI dependencies):**
   - `constants.ts`: Complete MCA 2-letter state/UT code lookup map (including legacy codes where applicable) and company classification code map (`PTC`, `PLC`, `FTC`, `GOI`, `SGC`, `ULL`, `GAT`, `NPL`, `OPC`).
   - `normalizer.ts`: Split mixed delimiters (`\n`, `\r\n`, `,`, `;`, `\t`, spaces), strip invisible BOM/zero-width Unicode characters (`\u200B-\u200D\uFEFF`), remove accidental wrapping quotes, uppercase strings, and provide optional deduplication with a removed-count summary.
   - `cinValidator.ts`: Two-stage syntax + semantic validator for 21-character CINs (`^([LU])(\d{5})([A-Z]{2})(\d{4})([A-Z]{3})(\d{6})$`). Validate listing status (`L`/`U`), 5-digit NIC code, valid MCA state code, incorporation year (`1857` to current year `2026`), recognized 3-letter company class, and non-zero 6-digit registration number (`!== "000000"`).
   - `llpinValidator.ts`: Validator for 7–8 character LLPINs (`^([A-Z]{3})-?(\d{4})$`), normalizing display format to `AAA-1234` and gracefully returning `"N/A (Not encoded in LLPIN)"` for fields not encoded in the string (listing status, state, year, industry code).
   - `validateBatch.ts`: Orchestrator returning aggregate KPI counts (`total`, `valid`, `invalid`, `companies`, `llps`, `duplicatesRemoved`) plus structured row results with exact character-level error explanations.

2. **Local-Only Performance & Security Layer:**
   - Offload batch validation to a dedicated **Web Worker** (`validator.worker.ts`) automatically when input exceeds `1,000` rows, with progress feedback and zero main-thread blocking.
   - Implement a **CSV export utility** (`exportCsv.ts`) with spreadsheet formula-injection neutralization (prefix cells starting with `=`, `+`, `-`, or `@` with a single quote `'`).
   - Add hardened security headers configuration (CSP with `connect-src 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `frame-ancestors 'none'`).

3. **FileSure-Inspired Design System & Creative 3D UI:**
   - Build a clean, authoritative light theme using CSS custom properties (`#F6F8FB` canvas, `#FFFFFF` cards/surfaces, `#0F2942` deep navy brand anchor, `#1D4ED8` interactive blue, `#065F46/#ECFDF5` valid status, `#991B1B/#FEF2F2` invalid status, `#5B21B6/#F5F3FF` LLP badge).
   - Use `Plus Jakarta Sans` or `Inter` for UI copy and `JetBrains Mono` with `font-variant-numeric: tabular-nums` for all CIN/LLPIN strings and counters.
   - Follow a strict `4px/8px` spacing scale on a `1280px–1440px` desktop 12-column grid (8 cols input/results workspace + 4 cols live batch telemetry & 3D inspector) collapsing cleanly to single-column cards on mobile (`375px`).
   - Build a **3D Entity Anatomy Prism** (using lightweight CSS 3D transforms with an automatic 2D SVG fallback if reduced-motion is enabled or WebGL context is unavailable) that visually decomposes the 6 segments of a hovered/selected CIN or 2 segments of an LLPIN and highlights the exact failing segment in red when invalid.

4. **First-Time User Experience & Interactive Controls:**
   - Zero-auth, zero-documentation onboarding: show placeholder examples, a one-click **"Load Sample Data (8 mixed IDs)"** button, and a subtle **"Runs 100% locally in your browser"** privacy badge.
   - Drag-and-drop `.csv` / `.txt` file upload into the bulk input area.
   - Clickable KPI cards (`Total`, `Valid`, `Invalid`, `Companies`, `LLPs`) that double as instant table filters, paired with live search and sort controls.
   - Virtualized results table (`@tanstack/react-virtual`) capable of smoothly rendering 10,000+ rows without lag.
   - Keyboard shortcuts: `Ctrl/Cmd + Enter` to validate, `/` to focus search, `Esc` to close the inspector drawer.
   - Screen-reader `aria-live="polite"` announcements upon validation completion.

5. **Testing & QA Suite:**
   - Comprehensive Vitest unit tests for valid/invalid CINs, LLPINs, Unicode edge cases, future years, `000000` serials, and CSV formula-injection escaping.

# Context
- **Target Users:** Chartered Accountants, Company Secretaries, corporate lawyers, and compliance teams who routinely paste confidential client entity lists and cannot risk sending data to external servers.
- **Visual Inspiration:** FileSure (`filesure.in`) corporate-compliance aesthetic—calm, structured, trustworthy light surfaces with restrained blue/navy authority—elevated with an interactive, non-gimmicky 3D anatomy inspector.
- **Environment:** Local-first SPA built with **React + TypeScript + Vite + Tailwind CSS**.

# Constraints
- **Zero Backend & Zero Auth:** All parsing, normalization, validation, filtering, and exporting must execute strictly inside the user's browser. Do not add external API calls, login screens, or telemetry/analytics scripts that touch user inputs.
- **No Sensitive Persistence:** Never store raw pasted CIN/LLPIN lists in `localStorage`, `IndexedDB`, or cookies. Only allow optional `sessionStorage` for non-sensitive UI filter preferences.
- **No Unsafe Rendering:** Never use `dangerouslySetInnerHTML`, `eval`, or unescaped HTML strings.
- **Accessibility & Motion Safety:** Meet WCAG AA contrast ratios; never rely on color alone (always pair status colors with icons and text labels); respect `prefers-reduced-motion` by gracefully switching the 3D inspector to a crisp static 2D segmented bar.
- **Performance Ceiling:** Keep the main UI thread responsive at 60fps for batches up to 10,000 rows, with a soft cap warning at 50,000 rows to prevent tab memory exhaustion.
- **Clean Code:** Write modular, strongly typed TypeScript with zero React dependencies inside `src/core/`. Keep comments minimal and concise.

# Examples

### Example 1 — Valid Listed Company CIN
- **Input:** `L17110MH1973PLC019786`
- **Parsed Output:**
  - `isValid`: `true`
  - `entityType`: `"Company"`
  - `listingStatus`: `"Listed"`
  - `industryCode`: `"17110"`
  - `state`: `"Maharashtra (MH)"`
  - `incorporationYear`: `1973`
  - `classification`: `"Public Limited (PLC)"`
  - `errors`: `[]`

### Example 2 — Valid LLPIN (Normalized from lowercase without hyphen)
- **Input:** `aaa1234`
- **Parsed Output:**
  - `normalized`: `"AAA-1234"`
  - `isValid`: `true`
  - `entityType`: `"LLP"`
  - `listingStatus`: `"N/A"`
  - `state`: `"N/A"`
  - `incorporationYear`: `null`
  - `classification`: `"Limited Liability Partnership"`
  - `errors`: `[]`

### Example 3 — Invalid CIN (Bad State Code + Zero Registration Number)
- **Input:** `U72900XX2029PTC000000`
- **Parsed Output:**
  - `isValid`: `false`
  - `entityType`: `"Company"`
  - `errors`:
    - `{ field: "state", code: "INVALID_STATE_CODE", message: "Unknown MCA state code 'XX' at positions 7–8." }`
    - `{ field: "incorporationYear", code: "FUTURE_YEAR", message: "Incorporation year 2029 cannot be later than 2026." }`
    - `{ field: "registrationNumber", code: "ZERO_REG_NO", message: "6-digit registration number cannot be 000000." }`

### Example 4 — Malformed String (Length Mismatch)
- **Input:** `U72900MH2020PTC12345` (20 chars)
- **Parsed Output:**
  - `isValid`: `false`
  - `entityType`: `"Unknown"`
  - `errors`:
    - `{ field: "length", code: "INVALID_LENGTH", message: "Expected 21 characters for a CIN or 7–8 for an LLPIN, received 20." }`

# Output Format
Respond by executing the build systematically in clear, labeled sections:
1. **Project Directory Tree** (exact file layout separating `core/`, `workers/`, `hooks/`, `components/`, `utils/`, and `tests/`).
2. **Core Engine Files** (`constants.ts`, `normalizer.ts`, `cinValidator.ts`, `llpinValidator.ts`, `validateBatch.ts`).
3. **Worker & Security Utilities** (`validator.worker.ts`, `exportCsv.ts`, and `vite.config.ts` / hosting CSP headers).
4. **Theme & Styling Tokens** (`index.css` with CSS custom properties, typography imports, and reduced-motion rules).
5. **UI Components** (`App.tsx`, `InputPanel.tsx`, `SummaryKPIBar.tsx`, `ResultsTable.tsx`, `AnatomyPrism3D.tsx`).
6. **Test Suite & Verification Checklist** (Vitest unit test file + brief manual QA steps to verify security, 10,000-row responsiveness, and mobile layout).
```

---

<FollowUp label="Want me to generate a ready-to-paste sample dataset of 25 tricky CINs and LLPINs for testing?" query="Generate a test dataset of 25 valid, invalid, and edge-case Indian CINs and LLPINs (including Unicode spaces, duplicates, and malformed strings) to paste into the validator."/>

<ElicitationsGroup message="Ways to extend this prompt before running it in Antigravity:">
  <Elicitation label="Tailor this prompt for a single-file HTML demo" query="Adapt the Antigravity prompt so it outputs a single standalone HTML file with zero build step while keeping the local-only security and 3D inspector."/>
  <Elicitation label="Add exact MCA state and class lookup tables" query="Provide the complete TypeScript constants file for all MCA 2-letter state codes and company classification codes."/>
</ElicitationsGroup>

---
Powered by [AI Exporter](https://saveai.net)