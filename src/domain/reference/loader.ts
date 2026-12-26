import manifestJson from '@ref/manifest.json';
import sourcesJson from '@ref/source-register.json';
import changelogJson from '@ref/changelog.json';
import verificationLogJson from '@ref/verification-log.json';
import cinRulesJson from '@ref/rules/cin-rules.json';
import llpinRulesJson from '@ref/rules/llpin-rules.json';
import classificationsJson from '@ref/classifications/company-classifications.json';
import statesUtsJson from '@ref/jurisdictions/states-uts.json';
import jurisdictionTokensJson from '@ref/jurisdictions/cin-jurisdiction-tokens.json';
import rocOfficesJson from '@ref/jurisdictions/roc-offices.json';
import rocJurisdictionMapJson from '@ref/jurisdictions/roc-jurisdiction-map.json';
import rdOfficesJson from '@ref/jurisdictions/rd-offices.json';
import nic1998Json from '@ref/nic/nic-1998.json';
import nic2004Json from '@ref/nic/nic-2004.json';
import nic2008Json from '@ref/nic/nic-2008.json';
import nic2025Json from '@ref/nic/nic-2025.json';
import conc1998To2004Json from '@ref/nic/concordances/nic-1998-to-2004.json';
import conc2004To2008Json from '@ref/nic/concordances/nic-2004-to-2008.json';
import conc2008To2025Json from '@ref/nic/concordances/nic-2008-to-2025.json';
import type { NicEdition, ProvenanceRecord, VerificationStatus } from '@/domain/types';

export interface SourceEntry {
  sourceId: string;
  title: string;
  publisher: string;
  url: string;
  sourceDate: string | null;
  verificationStatus: VerificationStatus;
  notes?: string;
}

export interface ClassificationEntry {
  code: string;
  label: string;
  description: string;
  category: string;
  minYearHint?: number;
  provenance: ProvenanceRecord;
}

export interface StateUtEntry {
  stateUtId: string;
  name: string;
  kind: 'state' | 'union_territory';
  status: string;
  provenance: ProvenanceRecord;
}

export interface JurisdictionTokenEntry {
  token: string;
  stateUtId: string;
  label: string;
  status: 'active' | 'legacy';
  provenance: ProvenanceRecord;
}

export interface RocOfficeEntry {
  rocCode: string;
  name: string;
  city: string;
  rdCode?: string;
  description?: string;
  districts?: string;
  contact?: string;
  email?: string;
  address?: string;
  provenance: ProvenanceRecord;
}

export interface RdOfficeEntry {
  rdCode: string;
  region: string;
  location: string;
  rocCodes: string[];
  contact: string | null;
  email: string;
  address: string | null;
  provenance: ProvenanceRecord;
}

export interface RocJurisdictionLink {
  rocCode: string;
  stateUtId: string;
  scope: 'full' | 'partial' | 'unverified';
  notes?: string;
}

export interface NicEntry {
  code: string;
  hierarchyLevel: 'section' | 'division' | 'group' | 'class' | 'subclass';
  description: string;
  verificationStatus: VerificationStatus;
  notes?: string;
}

export interface NicDataset {
  edition: NicEdition;
  structureDigits: number;
  coverageStatus: string;
  sourceId: string;
  notes: string;
  entries: NicEntry[];
}

export interface ConcordanceMapping {
  fromCode: string;
  toCode: string;
  relationship: '1:1' | '1:n' | 'n:1' | 'm:n' | 'partial';
  verificationStatus: VerificationStatus;
  notes?: string;
}

export interface ConcordanceDataset {
  fromEdition: NicEdition;
  toEdition: NicEdition;
  sourceId: string;
  coverageStatus: string;
  concordanceLevel?: string;
  mappings: ConcordanceMapping[];
}

export const REFERENCE_MANIFEST = manifestJson;
export const DATASET_VERSION = manifestJson.datasetVersion;
export const RULESET_VERSION = manifestJson.rulesetVersion;
export const SOURCE_REGISTER = sourcesJson as SourceEntry[];
export const CHANGELOG = changelogJson;
export const VERIFICATION_LOG = verificationLogJson;
export const CIN_RULES = cinRulesJson;
export const LLPIN_RULES = llpinRulesJson;

export const CLASSIFICATIONS_LIST = classificationsJson as ClassificationEntry[];
export const STATES_UTS_LIST = statesUtsJson as StateUtEntry[];
export const JURISDICTION_TOKENS_LIST = jurisdictionTokensJson as JurisdictionTokenEntry[];
export const ROC_OFFICES_LIST = rocOfficesJson as RocOfficeEntry[];
export const ROC_JURISDICTION_MAP = rocJurisdictionMapJson as RocJurisdictionLink[];
export const RD_OFFICES_LIST = rdOfficesJson as RdOfficeEntry[];

export const NIC_DATASETS: Record<NicEdition, NicDataset> = {
  'NIC-1998': nic1998Json as NicDataset,
  'NIC-2004': nic2004Json as NicDataset,
  'NIC-2008': nic2008Json as NicDataset,
  'NIC-2025': nic2025Json as NicDataset,
};

export const NIC_CONCORDANCES = {
  'NIC-1998->NIC-2004': conc1998To2004Json as ConcordanceDataset,
  'NIC-2004->NIC-2008': conc2004To2008Json as ConcordanceDataset,
  'NIC-2008->NIC-2025': conc2008To2025Json as ConcordanceDataset,
};

export const classificationMap = new Map<string, ClassificationEntry>(
  CLASSIFICATIONS_LIST.map((c) => [c.code, c]),
);

export const stateUtMap = new Map<string, StateUtEntry>(
  STATES_UTS_LIST.map((s) => [s.stateUtId, s]),
);

export const jurisdictionTokenMap = new Map<string, JurisdictionTokenEntry>(
  JURISDICTION_TOKENS_LIST.map((j) => [j.token, j]),
);

export const rocOfficeMap = new Map<string, RocOfficeEntry>(
  ROC_OFFICES_LIST.map((r) => [r.rocCode, r]),
);

export const rdOfficeMap = new Map<string, RdOfficeEntry>(
  RD_OFFICES_LIST.map((r) => [r.rdCode, r]),
);

export function getRocsForStateUt(
  stateUtId: string,
): Array<RocOfficeEntry & { scope: RocJurisdictionLink['scope']; notes?: string }> {
  const result: Array<RocOfficeEntry & { scope: RocJurisdictionLink['scope']; notes?: string }> = [];
  for (const link of ROC_JURISDICTION_MAP) {
    if (link.stateUtId !== stateUtId) continue;
    const office = rocOfficeMap.get(link.rocCode);
    if (!office) continue;
    result.push({ ...office, scope: link.scope, notes: link.notes });
  }
  return result;
}

export const sourceMap = new Map<string, SourceEntry>(
  SOURCE_REGISTER.map((s) => [s.sourceId, s]),
);
