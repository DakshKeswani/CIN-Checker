export type ValidationMode = 'strict' | 'lenient';
export type IdentifierType = 'CIN' | 'LLPIN' | 'UNKNOWN';
export type ValidationCategory = 'valid' | 'invalid' | 'incomplete' | 'unrecognised';
export type NicEdition = 'NIC-1998' | 'NIC-2004' | 'NIC-2008' | 'NIC-2025';
export type NicResolutionStatus =
  | 'resolved'
  | 'ambiguous'
  | 'unverified'
  | 'no_match'
  | 'not_applicable';

export type VerificationStatus =
  | 'verified'
  | 'partially_verified'
  | 'unverified'
  | 'deprecated';

export const MAX_BATCH_SIZE = 50_000;
export const DEFAULT_CHUNK_SIZE = 500;

export interface ProvenanceRecord {
  sourceId: string;
  sourceDate: string | null;
  verificationStatus: VerificationStatus;
  verifiedBy: string | null;
  verifiedAt: string | null;
  notes?: string;
}

export interface ValidationIssue {
  code: string;
  severity: 'error' | 'warning';
  component?: string;
  startIndex?: number;
  endIndex?: number;
  message: string;
  suggestion?: string;
}

export interface ComponentAnalysis {
  key: string;
  label: string;
  rawValue: string;
  startIndex: number;
  endIndex: number;
  isValid: boolean;
  decodedLabel: string | null;
  verificationStatus: VerificationStatus;
  notes?: string;
  provenance?: ProvenanceRecord;
}

export interface NicMatch {
  edition: NicEdition;
  code: string;
  description: string | null;
  hierarchyLevel: 'section' | 'division' | 'group' | 'class' | 'subclass';
  matchType: 'exact' | 'prefix_4digit' | 'concordance';
  relationship?: '1:1' | '1:n' | 'n:1' | 'm:n' | 'partial';
  verificationStatus: VerificationStatus;
  sourceId: string;
  notes?: string;
}

export interface NicAssessment {
  status: NicResolutionStatus;
  embeddedCode: string | null;
  candidateEditions: NicEdition[];
  matches: NicMatch[];
  explanation: string;
}

export interface ValidationResult {
  rowIndex: number;
  originalInput: string;
  normalizedInput: string;
  identifierType: IdentifierType;
  category: ValidationCategory;
  mode: ValidationMode;
  components: ComponentAnalysis[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  duplicateCount: number;
  isDuplicate: boolean;
  nicAssessment: NicAssessment;
  rulesetVersion: string;
  datasetVersion: string;
  sourceIds: string[];
  validatedAt: string;
}

export interface BatchCounts {
  valid: number;
  invalid: number;
  incomplete: number;
  unrecognised: number;
  withWarnings: number;
  duplicates: number;
}

export interface BatchMetaRecord {
  id: 'current';
  batchId: string;
  sourceType: 'paste' | 'csv' | 'xlsx' | 'xls';
  fileName?: string;
  sheetName?: string;
  columnName?: string;
  blankRowPolicy: 'preserve' | 'skip';
  mode: ValidationMode;
  rulesetVersion: string;
  datasetVersion: string;
  status: 'importing' | 'processing' | 'paused' | 'completed' | 'cancelled' | 'error';
  totalRows: number;
  processedRows: number;
  lastCheckpointRow: number;
  startedAt: string;
  completedAt?: string;
  counts: BatchCounts;
  errorMessage?: string;
}

export interface InputRowRecord {
  rowIndex: number;
  rawValue: string;
  isBlank: boolean;
  originalSheetRow?: number;
}

export interface ResultRecord extends ValidationResult {
  hasWarnings: 0 | 1;
  duplicateFlag: 0 | 1;
  nicStatus: NicResolutionStatus;
}

export interface SettingsRecord {
  id: 'preferences';
  theme: 'system' | 'dark' | 'light';
  defaultMode: ValidationMode;
  reducedMotionOverride?: boolean;
  updatedAt: string;
}

export interface ExportFilterSpec {
  search?: string;
  categories?: ValidationCategory[];
  identifierTypes?: IdentifierType[];
  onlyDuplicates?: boolean;
  onlyWarnings?: boolean;
  nicStatuses?: NicResolutionStatus[];
  sortBy?: 'rowIndex' | 'category' | 'identifierType' | 'normalizedInput' | 'duplicateCount';
  sortDir?: 'asc' | 'desc';
}
