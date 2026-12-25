import { NIC_CONCORDANCES, NIC_DATASETS } from '@/domain/reference/loader';
import type { NicAssessment, NicEdition, NicMatch } from '@/domain/types';

// Build O(1) lookup maps once on module initialization
const editionMaps: Record<NicEdition, Map<string, (typeof NIC_DATASETS)['NIC-2008']['entries'][number]>> = {
  'NIC-1998': new Map(NIC_DATASETS['NIC-1998'].entries.map((e) => [e.code, e])),
  'NIC-2004': new Map(NIC_DATASETS['NIC-2004'].entries.map((e) => [e.code, e])),
  'NIC-2008': new Map(NIC_DATASETS['NIC-2008'].entries.map((e) => [e.code, e])),
  'NIC-2025': new Map(NIC_DATASETS['NIC-2025'].entries.map((e) => [e.code, e])),
};

const conc98to04 = new Map<string, (typeof NIC_CONCORDANCES)['NIC-1998->NIC-2004']['mappings']>();
for (const m of NIC_CONCORDANCES['NIC-1998->NIC-2004'].mappings) {
  const list = conc98to04.get(m.fromCode) ?? [];
  list.push(m);
  conc98to04.set(m.fromCode, list);
}

const conc04to08 = new Map<string, (typeof NIC_CONCORDANCES)['NIC-2004->NIC-2008']['mappings']>();
for (const m of NIC_CONCORDANCES['NIC-2004->NIC-2008'].mappings) {
  const list = conc04to08.get(m.fromCode) ?? [];
  list.push(m);
  conc04to08.set(m.fromCode, list);
}

const conc08to25 = new Map<string, (typeof NIC_CONCORDANCES)['NIC-2008->NIC-2025']['mappings']>();
for (const m of NIC_CONCORDANCES['NIC-2008->NIC-2025'].mappings) {
  const list = conc08to25.get(m.fromCode) ?? [];
  list.push(m);
  conc08to25.set(m.fromCode, list);
}

/**
 * Determine plausible historical NIC editions from incorporation year.
 * CINs do NOT encode which NIC edition was used at allocation time.
 */
export function getCandidateEditions(incorporationYear: number | null): NicEdition[] {
  if (incorporationYear === null || Number.isNaN(incorporationYear)) {
    return ['NIC-1998', 'NIC-2004', 'NIC-2008', 'NIC-2025'];
  }
  if (incorporationYear < 2004) return ['NIC-1998', 'NIC-2004', 'NIC-2008'];
  if (incorporationYear < 2008) return ['NIC-2004', 'NIC-1998', 'NIC-2008'];
  if (incorporationYear < 2025) return ['NIC-2008', 'NIC-2004', 'NIC-2025'];
  return ['NIC-2008', 'NIC-2025'];
}

export function interpretNicCode(
  industryCode: string | null,
  incorporationYear: number | null,
): NicAssessment {
  if (!industryCode || !/^[0-9]{5}$/.test(industryCode)) {
    return {
      status: 'not_applicable',
      embeddedCode: industryCode,
      candidateEditions: [],
      matches: [],
      explanation: 'A valid 5-digit industry/activity code is required for NIC interpretation.',
    };
  }

  const candidateEditions = getCandidateEditions(incorporationYear);
  const matches: NicMatch[] = [];
  const prefix4 = industryCode.slice(0, 4);

  // Check exact 5-digit matches across NIC 1998 / 2004 / 2008
  for (const edition of ['NIC-1998', 'NIC-2004', 'NIC-2008'] as NicEdition[]) {
    const entry = editionMaps[edition].get(industryCode);
    if (entry) {
      matches.push({
        edition,
        code: entry.code,
        description: entry.description,
        hierarchyLevel: entry.hierarchyLevel,
        matchType: 'exact',
        verificationStatus: entry.verificationStatus,
        sourceId: NIC_DATASETS[edition].sourceId,
        notes: entry.notes,
      });
    }
  }

  // Follow concordances only when present in the curated dataset
  for (const link of conc98to04.get(industryCode) ?? []) {
    const target = editionMaps['NIC-2004'].get(link.toCode);
    if (target && !matches.some((m) => m.edition === 'NIC-2004' && m.code === target.code)) {
      matches.push({
        edition: 'NIC-2004',
        code: target.code,
        description: target.description,
        hierarchyLevel: target.hierarchyLevel,
        matchType: 'concordance',
        relationship: link.relationship,
        verificationStatus: link.verificationStatus,
        sourceId: NIC_CONCORDANCES['NIC-1998->NIC-2004'].sourceId,
        notes: link.notes,
      });
    }
  }

  for (const link of conc04to08.get(industryCode) ?? []) {
    const target = editionMaps['NIC-2008'].get(link.toCode);
    if (target && !matches.some((m) => m.edition === 'NIC-2008' && m.code === target.code)) {
      matches.push({
        edition: 'NIC-2008',
        code: target.code,
        description: target.description,
        hierarchyLevel: target.hierarchyLevel,
        matchType: 'concordance',
        relationship: link.relationship,
        verificationStatus: link.verificationStatus,
        sourceId: NIC_CONCORDANCES['NIC-2004->NIC-2008'].sourceId,
        notes: link.notes,
      });
    }
  }

  // Check NIC 2025 4-digit class concordance (NIC 2025 is 6-digit, CIN holds 5 digits)
  for (const link of conc08to25.get(prefix4) ?? []) {
    const target = editionMaps['NIC-2025'].get(link.toCode);
    matches.push({
      edition: 'NIC-2025',
      code: link.toCode,
      description: target?.description ?? null,
      hierarchyLevel: 'class',
      matchType: 'concordance',
      relationship: link.relationship,
      verificationStatus: link.verificationStatus,
      sourceId: NIC_CONCORDANCES['NIC-2008->NIC-2025'].sourceId,
      notes: link.notes,
    });
  }

  if (matches.length === 0) {
    return {
      status: 'no_match',
      embeddedCode: industryCode,
      candidateEditions,
      matches: [],
      explanation:
        `No entry for ${industryCode} is present in the bundled curated NIC subsets (NIC 1998/2004/2008/2025). ` +
        'This does not mean the code is invalid — CIN industry codes cannot be reliably mapped without the full official MoSPI codebook and allocation-era NIC edition.',
    };
  }

  const exactMatches = matches.filter((m) => m.matchType === 'exact');
  const uniqueDescriptions = new Set(matches.map((m) => m.description).filter(Boolean));
  const hasOnlyUnverified = matches.every((m) => m.verificationStatus === 'unverified');
  const hasPartialOrUnverified = matches.some(
    (m) => m.verificationStatus === 'partially_verified' || m.verificationStatus === 'unverified',
  );

  if (hasOnlyUnverified) {
    return {
      status: 'unverified',
      embeddedCode: industryCode,
      candidateEditions,
      matches,
      explanation:
        `Candidate reference links were found for ${industryCode}, but all bundled entries are marked unverified pending full official MoSPI codebook confirmation.`,
    };
  }

  if (exactMatches.length > 1 || uniqueDescriptions.size > 1) {
    return {
      status: 'ambiguous',
      embeddedCode: industryCode,
      candidateEditions,
      matches,
      explanation:
        `Code ${industryCode} matches multiple NIC editions or shifted meaning across revisions. ` +
        'Because CINs do not explicitly store the applicable NIC edition, this interpretation is marked ambiguous.',
    };
  }

  if (hasPartialOrUnverified) {
    return {
      status: 'unverified',
      embeddedCode: industryCode,
      candidateEditions,
      matches,
      explanation:
        `A curated baseline match exists for ${industryCode}, but the bundled NIC subset is partially verified. ` +
        'Confirm against official MoSPI publications (and remember NIC 2025 uses 6 digits while CIN embeds 5 digits).',
    };
  }

  return {
    status: 'resolved',
    embeddedCode: industryCode,
    candidateEditions,
    matches,
    explanation: `Matched ${industryCode} against verified bundled reference entry.`,
  };
}
