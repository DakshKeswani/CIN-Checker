import {
  CIN_RULES,
  DATASET_VERSION,
  RULESET_VERSION,
  classificationMap,
  getRocsForStateUt,
  jurisdictionTokenMap,
  stateUtMap,
} from '@/domain/reference/loader';
import { interpretNicCode } from '@/domain/nic/interpreter';
import type {
  ComponentAnalysis,
  ValidationCategory,
  ValidationIssue,
  ValidationMode,
  ValidationResult,
} from '@/domain/types';
import { normalizeInput } from './normalize';

const CURRENT_YEAR = new Date().getFullYear();

export function validateCin(
  raw: string,
  rowIndex: number,
  mode: ValidationMode,
  validatedAt: string,
): ValidationResult {
  const norm = normalizeInput(raw, mode);
  const value = norm.normalizedInput;
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const sourceIds = new Set<string>(['MCA-CIN-GUIDE']);

  // Strict mode formatting diagnostics
  if (mode === 'strict') {
    if (norm.hadSurroundingWhitespace) {
      errors.push({
        code: 'CIN_SURROUNDING_WHITESPACE',
        severity: 'error',
        message: 'Strict mode rejects leading or trailing whitespace.',
        suggestion: 'Switch to Lenient mode or remove surrounding whitespace.',
      });
    }
    if (norm.hadLowercase) {
      errors.push({
        code: 'CIN_LOWERCASE_CHARACTERS',
        severity: 'error',
        message: 'Strict mode requires uppercase ASCII letters only.',
        suggestion: 'Switch to Lenient mode or convert letters to uppercase.',
      });
    }
  } else {
    if (norm.hadSurroundingWhitespace) {
      warnings.push({
        code: 'NORMALIZED_WHITESPACE',
        severity: 'warning',
        message: 'Leading or trailing whitespace was trimmed in Lenient mode.',
      });
    }
    if (norm.hadLowercase) {
      warnings.push({
        code: 'NORMALIZED_CASE',
        severity: 'warning',
        message: 'Lowercase letters were converted to uppercase in Lenient mode.',
      });
    }
  }

  // Overall length check (trimmed for slicing clarity when diagnosing strict mode)
  const target = value.trim();
  const isLengthValid = value.length === CIN_RULES.canonicalLength;
  if (!isLengthValid) {
    errors.push({
      code: value.length < CIN_RULES.canonicalLength ? 'CIN_TOO_SHORT' : 'CIN_TOO_LONG',
      severity: 'error',
      message: `Expected 21 characters for a CIN, found ${value.length}.`,
      suggestion: 'Verify no digits or letters are missing or duplicated.',
    });
  }

  // Check for internal whitespace or non-alphanumeric characters
  if (/\s/.test(target)) {
    errors.push({
      code: 'CIN_INTERNAL_WHITESPACE',
      severity: 'error',
      message: 'CIN must not contain spaces or internal whitespace.',
    });
  }
  if (/[^A-Za-z0-9]/.test(value.trim())) {
    errors.push({
      code: 'CIN_INVALID_CHARACTERS',
      severity: 'error',
      message: 'CIN must contain only ASCII letters and digits (no hyphens or symbols).',
    });
  }

  // Slice components safely even on incomplete/invalid inputs so multiple errors can be reported
  const s = target.toUpperCase();
  const listingRaw = s.slice(0, 1);
  const industryRaw = s.slice(1, 6);
  const tokenRaw = s.slice(6, 8);
  const yearRaw = s.slice(8, 12);
  const classRaw = s.slice(12, 15);
  const regRaw = s.slice(15, 21);

  const components: ComponentAnalysis[] = [];

  // 1. Listing Status
  const listingValid = /^[LU]$/.test(listingRaw);
  const listingMeta = listingValid
    ? CIN_RULES.listingStatuses[listingRaw as 'L' | 'U']
    : undefined;
  if (!listingValid) {
    errors.push({
      code: 'CIN_INVALID_LISTING_STATUS',
      severity: 'error',
      component: 'listingStatus',
      startIndex: 0,
      endIndex: 1,
      message: `Listing status "${listingRaw || '∅'}" must be "L" (Listed) or "U" (Unlisted).`,
    });
  }
  components.push({
    key: 'listingStatus',
    label: 'Listing Status',
    rawValue: listingRaw,
    startIndex: 0,
    endIndex: 1,
    isValid: listingValid,
    decodedLabel: listingMeta?.label ?? null,
    verificationStatus: listingMeta ? 'verified' : 'unverified',
    notes: listingMeta?.description,
  });

  // 2. Industry / Activity Code (5 digits)
  const industryValid = /^[0-9]{5}$/.test(industryRaw);
  if (!industryValid) {
    errors.push({
      code: 'CIN_INVALID_INDUSTRY_CODE',
      severity: 'error',
      component: 'industryCode',
      startIndex: 1,
      endIndex: 6,
      message: `Industry/activity code "${industryRaw || '∅'}" must be exactly 5 digits.`,
      suggestion: 'Do not confuse this embedded 5-digit code with the separate MCA Activity Code report field.',
    });
  }

  // 3. Jurisdiction / State Token (2 letters)
  const tokenFormatValid = /^[A-Z]{2}$/.test(tokenRaw);
  const tokenEntry = tokenFormatValid ? jurisdictionTokenMap.get(tokenRaw) : undefined;
  const stateUt = tokenEntry ? stateUtMap.get(tokenEntry.stateUtId) : undefined;
  const rocs = stateUt ? getRocsForStateUt(stateUt.stateUtId) : [];

  if (!tokenFormatValid) {
    errors.push({
      code: 'CIN_INVALID_JURISDICTION_TOKEN',
      severity: 'error',
      component: 'jurisdictionToken',
      startIndex: 6,
      endIndex: 8,
      message: `Jurisdiction token "${tokenRaw || '∅'}" must be 2 uppercase letters.`,
    });
  } else if (!tokenEntry) {
    errors.push({
      code: 'CIN_UNKNOWN_JURISDICTION_TOKEN',
      severity: 'error',
      component: 'jurisdictionToken',
      startIndex: 6,
      endIndex: 8,
      message: `Jurisdiction token "${tokenRaw}" is not present in the bundled CIN jurisdiction token reference dataset.`,
    });
  } else {
    sourceIds.add(tokenEntry.provenance.sourceId);
    if (tokenEntry.status === 'legacy') {
      warnings.push({
        code: 'CIN_LEGACY_JURISDICTION_TOKEN',
        severity: 'warning',
        component: 'jurisdictionToken',
        message: `"${tokenRaw}" is a legacy/alternate token for ${stateUt?.name ?? tokenEntry.label}. ${tokenEntry.provenance.notes ?? ''}`.trim(),
      });
    }
    if (tokenEntry.provenance.verificationStatus === 'unverified') {
      warnings.push({
        code: 'CIN_UNVERIFIED_JURISDICTION_TOKEN',
        severity: 'warning',
        component: 'jurisdictionToken',
        message: `Jurisdiction token "${tokenRaw}" is flagged as unverified in the bundled reference dataset.`,
      });
    }
    if (rocs.length > 1) {
      warnings.push({
        code: 'CIN_MULTI_ROC_STATE',
        severity: 'warning',
        component: 'jurisdictionToken',
        message: `${stateUt?.name ?? tokenRaw} spans multiple ROC offices (${rocs.map((r) => `${r.name} [${r.rocCode}]`).join(', ')}). A CIN jurisdiction token cannot uniquely identify which ROC office holds the company.`,
      });
    }
  }

  // 4. Incorporation Year (4 digits)
  const yearFormatValid = /^[0-9]{4}$/.test(yearRaw);
  const yearNum = yearFormatValid ? Number.parseInt(yearRaw, 10) : null;
  let yearValid = yearFormatValid;
  if (!yearFormatValid) {
    errors.push({
      code: 'CIN_INVALID_INCORPORATION_YEAR',
      severity: 'error',
      component: 'incorporationYear',
      startIndex: 8,
      endIndex: 12,
      message: `Incorporation year "${yearRaw || '∅'}" must be a 4-digit year.`,
    });
  } else if (yearNum !== null && yearNum < CIN_RULES.minIncorporationYear) {
    yearValid = false;
    errors.push({
      code: 'CIN_YEAR_OUT_OF_RANGE',
      severity: 'error',
      component: 'incorporationYear',
      startIndex: 8,
      endIndex: 12,
      message: `Incorporation year ${yearNum} precedes ${CIN_RULES.minIncorporationYear} (Joint Stock Companies Act era).`,
    });
  } else if (yearNum !== null && yearNum > CURRENT_YEAR + CIN_RULES.maxFutureYearBuffer) {
    yearValid = false;
    errors.push({
      code: 'CIN_FUTURE_YEAR',
      severity: 'error',
      component: 'incorporationYear',
      startIndex: 8,
      endIndex: 12,
      message: `Incorporation year ${yearNum} is in the future (current year: ${CURRENT_YEAR}).`,
    });
  }

  // NIC assessment (runs whenever 5-digit industry code is structurally valid)
  const nicAssessment = interpretNicCode(industryValid ? industryRaw : null, yearNum);
  for (const m of nicAssessment.matches) {
    sourceIds.add(m.sourceId);
  }
  if (industryValid && nicAssessment.status === 'ambiguous') {
    warnings.push({
      code: 'NIC_AMBIGUOUS_INTERPRETATION',
      severity: 'warning',
      component: 'industryCode',
      message: nicAssessment.explanation,
    });
  } else if (industryValid && nicAssessment.status === 'unverified') {
    warnings.push({
      code: 'NIC_UNVERIFIED_INTERPRETATION',
      severity: 'warning',
      component: 'industryCode',
      message: nicAssessment.explanation,
    });
  } else if (industryValid && nicAssessment.status === 'no_match') {
    warnings.push({
      code: 'NIC_NO_MATCH_IN_SUBSET',
      severity: 'warning',
      component: 'industryCode',
      message: 'Embedded 5-digit code is not present in the bundled curated NIC subsets.',
    });
  }

  const nicSummaryLabel =
    nicAssessment.matches.length > 0
      ? `${nicAssessment.matches[0].description ?? 'Candidate match'} (${nicAssessment.status})`
      : null;

  components.push({
    key: 'industryCode',
    label: 'Industry / Activity Code',
    rawValue: industryRaw,
    startIndex: 1,
    endIndex: 6,
    isValid: industryValid,
    decodedLabel: nicSummaryLabel,
    verificationStatus:
      nicAssessment.status === 'resolved'
        ? 'verified'
        : nicAssessment.status === 'ambiguous'
          ? 'partially_verified'
          : 'unverified',
    notes: nicAssessment.explanation,
  });

  const rocNote =
    rocs.length > 0
      ? `Associated ROC office(s): ${rocs.map((r) => `${r.name} [${r.rocCode}] (${r.scope})`).join(', ')}.`
      : 'No ROC mapping recorded.';
  components.push({
    key: 'jurisdictionToken',
    label: 'State / Jurisdiction Token',
    rawValue: tokenRaw,
    startIndex: 6,
    endIndex: 8,
    isValid: tokenFormatValid && Boolean(tokenEntry),
    decodedLabel: stateUt?.name ?? tokenEntry?.label ?? null,
    verificationStatus: tokenEntry?.provenance.verificationStatus ?? 'unverified',
    notes: `${tokenEntry?.provenance.notes ?? ''} ${rocNote}`.trim(),
    provenance: tokenEntry?.provenance,
  });

  components.push({
    key: 'incorporationYear',
    label: 'Incorporation Year',
    rawValue: yearRaw,
    startIndex: 8,
    endIndex: 12,
    isValid: yearValid,
    decodedLabel: yearValid && yearNum !== null ? `Year ${yearNum}` : null,
    verificationStatus: yearValid ? 'verified' : 'unverified',
  });

  // 5. Company Classification (3 letters)
  const classFormatValid = /^[A-Z]{3}$/.test(classRaw);
  const classEntry = classFormatValid ? classificationMap.get(classRaw) : undefined;
  if (!classFormatValid) {
    errors.push({
      code: 'CIN_INVALID_CLASSIFICATION_FORMAT',
      severity: 'error',
      component: 'companyClassification',
      startIndex: 12,
      endIndex: 15,
      message: `Company classification "${classRaw || '∅'}" must be 3 uppercase letters.`,
    });
  } else if (!classEntry) {
    errors.push({
      code: 'CIN_UNKNOWN_CLASSIFICATION',
      severity: 'error',
      component: 'companyClassification',
      startIndex: 12,
      endIndex: 15,
      message: `Classification code "${classRaw}" is not in the bundled company classification dataset.`,
    });
  } else {
    sourceIds.add(classEntry.provenance.sourceId);
    if (classEntry.provenance.verificationStatus === 'unverified') {
      warnings.push({
        code: 'CIN_UNVERIFIED_CLASSIFICATION',
        severity: 'warning',
        component: 'companyClassification',
        message: `Classification "${classRaw}" is marked unverified pending authoritative MCA circular confirmation.`,
      });
    }
    if (classEntry.minYearHint && yearNum !== null && yearNum < classEntry.minYearHint) {
      warnings.push({
        code: 'CIN_CLASSIFICATION_YEAR_ANOMALY',
        severity: 'warning',
        component: 'companyClassification',
        message: `${classEntry.label} (${classRaw}) was introduced from ${classEntry.minYearHint}, which is later than incorporation year ${yearNum}.`,
      });
    }
  }

  components.push({
    key: 'companyClassification',
    label: 'Company Classification',
    rawValue: classRaw,
    startIndex: 12,
    endIndex: 15,
    isValid: classFormatValid && Boolean(classEntry),
    decodedLabel: classEntry?.label ?? null,
    verificationStatus: classEntry?.provenance.verificationStatus ?? 'unverified',
    notes: classEntry?.description,
    provenance: classEntry?.provenance,
  });

  // 6. ROC Registration Number (6 digits)
  const regValid = /^[0-9]{6}$/.test(regRaw);
  if (!regValid) {
    errors.push({
      code: 'CIN_INVALID_REGISTRATION_NUMBER',
      severity: 'error',
      component: 'registrationNumber',
      startIndex: 15,
      endIndex: 21,
      message: `ROC registration number "${regRaw || '∅'}" must be exactly 6 digits.`,
    });
  }
  components.push({
    key: 'registrationNumber',
    label: 'ROC Registration Number',
    rawValue: regRaw,
    startIndex: 15,
    endIndex: 21,
    isValid: regValid,
    decodedLabel: regValid ? `Serial #${regRaw}` : null,
    verificationStatus: regValid ? 'verified' : 'unverified',
    notes: 'Sequential 6-digit registration number issued by the Registrar of Companies.',
  });

  let category: ValidationCategory = 'valid';
  if (errors.length > 0) {
    category =
      value.length > 0 && value.length < CIN_RULES.canonicalLength && !/[^A-Za-z0-9]/.test(target)
        ? 'incomplete'
        : 'invalid';
  }

  return {
    rowIndex,
    originalInput: norm.originalInput,
    normalizedInput: norm.normalizedInput,
    identifierType: 'CIN',
    category,
    mode,
    components,
    errors,
    warnings,
    duplicateCount: 1,
    isDuplicate: false,
    nicAssessment,
    rulesetVersion: RULESET_VERSION,
    datasetVersion: DATASET_VERSION,
    sourceIds: Array.from(sourceIds),
    validatedAt,
  };
}
