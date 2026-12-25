import { DATASET_VERSION, LLPIN_RULES, RULESET_VERSION } from '@/domain/reference/loader';
import type {
  ComponentAnalysis,
  ValidationCategory,
  ValidationIssue,
  ValidationMode,
  ValidationResult,
} from '@/domain/types';
import { normalizeInput } from './normalize';

export function validateLlpin(
  raw: string,
  rowIndex: number,
  mode: ValidationMode,
  validatedAt: string,
): ValidationResult {
  const norm = normalizeInput(raw, mode);
  const value = norm.normalizedInput;
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const sourceIds = ['MCA-LLPIN-RULES'];

  if (mode === 'strict') {
    if (norm.hadSurroundingWhitespace) {
      errors.push({
        code: 'LLPIN_SURROUNDING_WHITESPACE',
        severity: 'error',
        message: 'Strict mode rejects leading or trailing whitespace.',
        suggestion: 'Switch to Lenient mode or remove surrounding whitespace.',
      });
    }
    if (norm.hadLowercase) {
      errors.push({
        code: 'LLPIN_LOWERCASE_CHARACTERS',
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

  const trimmed = value.trim().toUpperCase();
  const isMissingHyphen = /^[A-Z]{3}[0-9]{4}$/.test(trimmed);

  if (isMissingHyphen) {
    errors.push({
      code: 'LLPIN_MISSING_HYPHEN',
      severity: 'error',
      component: 'separator',
      startIndex: 3,
      endIndex: 3,
      message: 'Missing required ASCII hyphen separator between the 3-letter prefix and 4-digit sequence.',
      suggestion: `Expected format: ${trimmed.slice(0, 3)}-${trimmed.slice(3)}. Lenient mode does not auto-insert missing separators.`,
    });
  } else if (value.length !== LLPIN_RULES.canonicalLength) {
    errors.push({
      code: value.length < LLPIN_RULES.canonicalLength ? 'LLPIN_TOO_SHORT' : 'LLPIN_TOO_LONG',
      severity: 'error',
      message: `Expected 8 characters (AAA-NNNN including ASCII hyphen), found ${value.length}.`,
    });
  }

  const prefixRaw = isMissingHyphen ? trimmed.slice(0, 3) : trimmed.slice(0, 3);
  const separatorRaw = isMissingHyphen ? '' : trimmed.slice(3, 4);
  const sequenceRaw = isMissingHyphen ? trimmed.slice(3, 7) : trimmed.slice(4, 8);

  const prefixValid = /^[A-Z]{3}$/.test(prefixRaw);
  const separatorValid = separatorRaw === '-';
  const sequenceValid = /^[0-9]{4}$/.test(sequenceRaw);

  if (!prefixValid) {
    errors.push({
      code: 'LLPIN_INVALID_PREFIX',
      severity: 'error',
      component: 'prefix',
      startIndex: 0,
      endIndex: 3,
      message: `Alphabetic prefix "${prefixRaw || '∅'}" must be exactly 3 uppercase ASCII letters (A–Z).`,
    });
  }

  if (!separatorValid && !isMissingHyphen) {
    errors.push({
      code: 'LLPIN_INVALID_SEPARATOR',
      severity: 'error',
      component: 'separator',
      startIndex: 3,
      endIndex: 4,
      message: `Separator "${separatorRaw || '∅'}" must be a standard ASCII hyphen ("-").`,
    });
  }

  if (!sequenceValid) {
    errors.push({
      code: 'LLPIN_INVALID_SEQUENCE',
      severity: 'error',
      component: 'sequence',
      startIndex: 4,
      endIndex: 8,
      message: `Numeric sequence "${sequenceRaw || '∅'}" must be exactly 4 digits (0–9).`,
    });
  }

  warnings.push({
    code: 'LLPIN_NON_DECODABLE_ATTRIBUTES',
    severity: 'warning',
    message:
      'LLPINs do not encode state/jurisdiction, ROC office, industry (NIC), incorporation year, or company classification.',
  });

  const components: ComponentAnalysis[] = [
    {
      key: 'prefix',
      label: 'Alphabetic Prefix',
      rawValue: prefixRaw,
      startIndex: 0,
      endIndex: 3,
      isValid: prefixValid,
      decodedLabel: prefixValid ? `Sequential prefix "${prefixRaw}"` : null,
      verificationStatus: prefixValid ? 'partially_verified' : 'unverified',
      notes: 'System-assigned 3-letter prefix; carries no state or industry meaning.',
    },
    {
      key: 'separator',
      label: 'Separator Hyphen',
      rawValue: separatorRaw,
      startIndex: 3,
      endIndex: isMissingHyphen ? 3 : 4,
      isValid: separatorValid,
      decodedLabel: separatorValid ? 'ASCII hyphen (-)' : null,
      verificationStatus: separatorValid ? 'verified' : 'unverified',
    },
    {
      key: 'sequence',
      label: 'Numeric Sequence',
      rawValue: sequenceRaw,
      startIndex: isMissingHyphen ? 3 : 4,
      endIndex: isMissingHyphen ? 7 : 8,
      isValid: sequenceValid,
      decodedLabel: sequenceValid ? `Serial ${sequenceRaw}` : null,
      verificationStatus: sequenceValid ? 'verified' : 'unverified',
      notes: '4-digit sequential number; does not encode year of incorporation.',
    },
  ];

  let category: ValidationCategory = 'valid';
  if (errors.length > 0) {
    category = isMissingHyphen
      ? 'invalid'
      : value.length > 0 && value.length < LLPIN_RULES.canonicalLength
        ? 'incomplete'
        : 'invalid';
  }

  return {
    rowIndex,
    originalInput: norm.originalInput,
    normalizedInput: norm.normalizedInput,
    identifierType: 'LLPIN',
    category,
    mode,
    components,
    errors,
    warnings,
    duplicateCount: 1,
    isDuplicate: false,
    nicAssessment: {
      status: 'not_applicable',
      embeddedCode: null,
      candidateEditions: [],
      matches: [],
      explanation:
        'Not applicable: LLPINs do not encode an industry/NIC code, state, incorporation year, or company classification.',
    },
    rulesetVersion: RULESET_VERSION,
    datasetVersion: DATASET_VERSION,
    sourceIds,
    validatedAt,
  };
}
