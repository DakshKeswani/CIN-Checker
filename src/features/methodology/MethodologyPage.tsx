import * as Tabs from '@radix-ui/react-tabs';
import {
  CHANGELOG,
  CIN_RULES,
  CLASSIFICATIONS_LIST,
  DATASET_VERSION,
  JURISDICTION_TOKENS_LIST,
  LLPIN_RULES,
  NIC_DATASETS,
  RD_OFFICES_LIST,
  REFERENCE_MANIFEST,
  ROC_OFFICES_LIST,
  RULESET_VERSION,
  SOURCE_REGISTER,
  VERIFICATION_LOG,
} from '@/domain/reference/loader';

export function MethodologyPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Methodology &amp; Sources</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Full transparency into validation rules, versioned datasets, SHA-256 hashes, provenance,
          and known limitations.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs">
          <span className="rounded-full border border-[var(--border-accent)] bg-[var(--accent-soft)] px-3 py-1 text-[var(--accent)]">
            Ruleset v{RULESET_VERSION}
          </span>
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[var(--text-secondary)]">
            Dataset v{DATASET_VERSION}
          </span>
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[var(--text-secondary)]">
            {REFERENCE_MANIFEST.files.length} bundled dataset files
          </span>
        </div>
      </div>

      <Tabs.Root defaultValue="rules" className="space-y-4">
        <Tabs.List className="flex flex-wrap gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          {[
            { id: 'rules', label: 'Validation Rules' },
            { id: 'nic', label: 'Historical NIC' },
            { id: 'jurisdictions', label: 'Jurisdiction & ROC' },
            { id: 'sources', label: 'Source Register & Hashes' },
            { id: 'limitations', label: 'Limitations & Log' },
          ].map((t) => (
            <Tabs.Trigger
              key={t.id}
              value={t.id}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors data-[state=active]:bg-[var(--accent)] data-[state=active]:text-white"
            >
              {t.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value="rules" className="glass-surface rounded-2xl p-6 space-y-6">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">CIN Structure (21 characters)</h2>
            <p className="font-mono text-xs text-[var(--accent)]">{CIN_RULES.canonicalPattern}</p>
            <p className="text-sm text-[var(--text-secondary)]">{CIN_RULES.notes}</p>
            <div className="grid gap-2 pt-2 sm:grid-cols-2 lg:grid-cols-3">
              {CIN_RULES.components.map((c) => (
                <div key={c.key} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]/60 p-3 text-xs">
                  <div className="font-medium">{c.label}</div>
                  <div className="mt-1 font-mono text-[var(--text-muted)]">
                    Chars {c.startIndex + 1}–{c.endIndex} · {c.pattern}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-5">
            <h2 className="text-lg font-semibold">LLPIN Structure (8 characters incl. hyphen)</h2>
            <p className="font-mono text-xs text-[var(--accent)]">{LLPIN_RULES.canonicalPattern}</p>
            <p className="text-sm text-[var(--text-secondary)]">
              {LLPIN_RULES.provenance.notes}
            </p>
          </div>

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-5">
            <h2 className="text-lg font-semibold">Company Classification Codes</h2>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-input)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Label</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {CLASSIFICATIONS_LIST.map((c) => (
                    <tr key={c.code}>
                      <td className="px-3 py-2 font-mono font-semibold">{c.code}</td>
                      <td className="px-3 py-2">{c.label}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{c.provenance.verificationStatus}</td>
                      <td className="px-3 py-2 text-[var(--text-muted)]">{c.provenance.notes ?? c.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="nic" className="glass-surface rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold">Historical NIC Methodology (1998 → 2025)</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            CINs embed a 5-digit industry code without storing which NIC edition applied at
            incorporation. Importantly, <strong>MoSPI NIC 2025</strong> introduced a 6-digit structure
            with official concordance to NIC 2008 published at the 4-digit class level. Therefore,
            this tool reports <code className="font-mono text-xs">resolved</code>,{' '}
            <code className="font-mono text-xs">ambiguous</code>,{' '}
            <code className="font-mono text-xs">unverified</code>, or{' '}
            <code className="font-mono text-xs">no_match</code> rather than guessing.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {Object.values(NIC_DATASETS).map((ds) => (
              <div key={ds.edition} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]/60 p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-semibold">
                  <span>{ds.edition}</span>
                  <span className="font-mono text-[var(--text-muted)]">
                    {ds.structureDigits}-digit · {ds.entries.length} bundled entries
                  </span>
                </div>
                <p className="text-[var(--text-muted)]">Coverage: {ds.coverageStatus}</p>
                <p className="text-[var(--text-secondary)]">{ds.notes}</p>
              </div>
            ))}
          </div>
        </Tabs.Content>

        <Tabs.Content value="jurisdictions" className="glass-surface rounded-2xl p-6 space-y-6">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">CIN Jurisdiction Tokens vs. ROC Office Codes</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              CIN characters 7–8 store a 2-letter jurisdiction token — <strong>not</strong> a unique
              ROC office code. States like Maharashtra (<code>MH</code>), Delhi (<code>DL</code>),
              Uttar Pradesh (<code>UP</code>), West Bengal (<code>WB</code>), and Tamil Nadu (
              <code>TN</code>) span multiple ROC offices. Codes also collide semantically across
              systems: <code>DD</code> is a legacy CIN token for Daman &amp; Diu but the ROC office
              code for Uttarakhand; <code>CT</code> is a CIN token for Chhattisgarh but the ROC
              office code for Cuttack (Odisha).
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border-subtle)] p-4 text-xs space-y-1">
              <div className="font-semibold">CIN Jurisdiction Tokens</div>
              <div className="font-mono text-2xl text-[var(--accent)]">
                {JURISDICTION_TOKENS_LIST.length}
              </div>
              <p className="text-[var(--text-muted)]">Active and legacy/alternate CIN tokens.</p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] p-4 text-xs space-y-1">
              <div className="font-semibold">ROC Offices</div>
              <div className="font-mono text-2xl text-[var(--accent)]">{ROC_OFFICES_LIST.length}</div>
              <p className="text-[var(--text-muted)]">Mapped via roc-jurisdiction-map.json.</p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] p-4 text-xs space-y-1">
              <div className="font-semibold">Regional Directorates (RD)</div>
              <div className="font-mono text-2xl text-[var(--accent)]">{RD_OFFICES_LIST.length}</div>
              <p className="text-[var(--text-muted)]">Mapped via rd-offices.json.</p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-semibold">ROC Offices ({ROC_OFFICES_LIST.length})</h3>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-input)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">RoC Code</th>
                    <th className="px-3 py-2">RoC Office</th>
                    <th className="px-3 py-2">RD</th>
                    <th className="px-3 py-2">State / UT / Districts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {ROC_OFFICES_LIST.map((r) => (
                    <tr key={r.rocCode}>
                      <td className="px-3 py-2 font-mono font-semibold">{r.rocCode}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{r.name}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[var(--text-muted)]">{r.rdCode ?? '—'}</td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">{r.districts ?? r.city}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-semibold">Regional Directorates ({RD_OFFICES_LIST.length})</h3>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-input)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">Region</th>
                    <th className="px-3 py-2">Location</th>
                    <th className="px-3 py-2">ROC Codes</th>
                    <th className="px-3 py-2">Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {RD_OFFICES_LIST.map((rd) => (
                    <tr key={rd.rdCode}>
                      <td className="px-3 py-2 font-medium">{rd.region}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{rd.location}</td>
                      <td className="px-3 py-2 font-mono">{rd.rocCodes.join(', ')}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[var(--text-muted)]">{rd.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="sources" className="glass-surface rounded-2xl p-6 space-y-6">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">Source Register</h2>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-input)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">Source ID</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {SOURCE_REGISTER.map((s) => (
                    <tr key={s.sourceId}>
                      <td className="px-3 py-2 font-mono font-medium">{s.sourceId}</td>
                      <td className="px-3 py-2">
                        <a href={s.url} target="_blank" rel="noreferrer" className="text-[var(--accent)] hover:underline">
                          {s.title}
                        </a>
                      </td>
                      <td className="px-3 py-2 font-mono">{s.verificationStatus}</td>
                      <td className="px-3 py-2 font-mono text-[var(--text-muted)]">{s.sourceDate ?? 'Undated'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold">Dataset Integrity Manifest (SHA-256)</h2>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[var(--bg-input)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">File</th>
                    <th className="px-3 py-2">Records</th>
                    <th className="px-3 py-2">SHA-256</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {REFERENCE_MANIFEST.files.map((f) => (
                    <tr key={f.path}>
                      <td className="px-3 py-2">{f.path}</td>
                      <td className="px-3 py-2">{f.recordCount}</td>
                      <td className="px-3 py-2 text-[var(--text-muted)]">{f.sha256.slice(0, 24)}…</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="limitations" className="glass-surface rounded-2xl p-6 space-y-5 text-sm text-[var(--text-secondary)]">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Known Limitations</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Does <strong>not</strong> perform live MCA registry lookup or verify active company status.</li>
              <li>Full official MoSPI NIC 1998/2004/2008/2025 codebooks are not yet ingested; curated baseline subsets are bundled and clearly marked.</li>
              <li>District-to-ROC splits within multi-ROC states (e.g., MH, TN) cannot be inferred from a CIN alone.</li>
              <li>Edge/legacy classification codes (<code>FLC</code>, <code>GAP</code>, <code>GAT</code>) remain flagged as <code>unverified</code> pending primary MCA circular review.</li>
            </ul>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-4 space-y-2">
            <h3 className="font-semibold text-[var(--text-primary)]">Verification Log</h3>
            {VERIFICATION_LOG.map((entry) => (
              <div key={entry.logId} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)]/60 p-3 text-xs">
                <span className="font-mono text-[var(--accent)]">{entry.logId}</span> ·{' '}
                <span className="font-mono">{entry.scope}</span> ({entry.status}) — {entry.summary}
              </div>
            ))}
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-4 space-y-2">
            <h3 className="font-semibold text-[var(--text-primary)]">Changelog</h3>
            {CHANGELOG.map((item) => (
              <div key={item.version} className="text-xs space-y-1">
                <div className="font-mono font-medium">
                  v{item.version} ({item.date})
                </div>
                <ul className="list-disc pl-5 text-[var(--text-muted)]">
                  {item.changes.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
