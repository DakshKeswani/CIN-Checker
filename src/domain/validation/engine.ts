import { DATASET_VERSION, RULESET_VERSION } from '@/domain/reference/loader';
import type { IdentifierType, ValidationMode, ValidationResult } from '@/domain/types';
import { validateCin } from './cin';
import { validateLlpin } from './llpin';
import { normalizeInput } from './normalize';

// Guardrails so unrelated identifier formats are NEVER misclassified as CINs/LLPINs
const FCIN_PATTERN = /^F[0-9]{5}$/i;
const FLLPIN_PATTERN = /^F[0-9]{5}$|^F[A-Z]{2}-[0-9]{4}$/i;
const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/i;
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i;

export function detectIdentifierType(raw: string): {
  type: IdentifierType;
  hint?: string;
} {
  const s = raw.trim().toUpperCase();
  if (!s) return { type: 'UNKNOWN', hint: 'Blank / empty value.' };

  // Explicit unrelated Indian corporate/tax identifiers
  if (FCIN_PATTERN.test(s)) {
    return {
      type: 'UNKNOWN',
      hint: 'Looks like a Foreign Company Identification Number (FCIN), which is separate from CIN.',
    };
  }
  if (FLLPIN_PATTERN.test(s) && s.startsWith('F') && s.includes('-')) {
    return {
      type: 'UNKNOWN',
      hint: 'Looks like a Foreign LLPIN (FLLPIN), which is outside standard domestic LLPIN scope.',
    };
  }
  if (GSTIN_PATTERN.test(s)) {
    return { type: 'UNKNOWN', hint: 'Looks like a 15-character GSTIN, not a CIN or LLPIN.' };
  }
  if (PAN_PATTERN.test(s)) {
    return { type: 'UNKNOWN', hint: 'Looks like a 10-character PAN, not a CIN or LLPIN.' };
  }

  // LLPIN candidate: 3 letters + separator/no separator + 4 digits (e.g. ABC-1733, ABC1733, ABC_1733)
  if (/^[A-Z]{3}[^A-Z0-9]?[0-9]{4}$/.test(s) || (/^[A-Z]{2,4}-[0-9]{1,5}$/.test(s) && s.length <= 10)) {
    return { type: 'LLPIN' };
  }

  // CIN candidate: starts with L/U followed by digits/letters and roughly CIN length (15–25)
  if (/^[LU][0-9A-Z]{13,24}$/.test(s)) {
    return { type: 'CIN' };
  }
  if (s.length === 21 && /^[A-Z0-9]{21}$/.test(s)) {
    return { type: 'CIN' };
  }

  return {
    type: 'UNKNOWN',
    hint: 'Does not match recognisable CIN (21 chars) or LLPIN (AAA-NNNN) patterns.',
  };
}

export function validateOne(
  raw: string,
  rowIndex: number,
  mode: ValidationMode,
  validatedAt = new Date().toISOString(),
): ValidationResult {
  const detection = detectIdentifierType(raw);

  if (detection.type === 'CIN') {
    return validateCin(raw, rowIndex, mode, validatedAt);
  }
  if (detection.type === 'LLPIN') {
    return validateLlpin(raw, rowIndex, mode, validatedAt);
  }

  const norm = normalizeInput(raw, mode);
  const isBlank = raw.trim().length === 0;

  return {
    rowIndex,
    originalInput: norm.originalInput,
    normalizedInput: norm.normalizedInput,
    identifierType: 'UNKNOWN',
    category: isBlank ? 'incomplete' : 'unrecognised',
    mode,
    components: [],
    errors: [
      {
        code: isBlank ? 'INPUT_BLANK' : 'UNRECOGNISED_IDENTIFIER',
        severity: 'error',
        message: isBlank
          ? 'Blank or empty input row.'
          : (detection.hint ?? 'Value does not match any supported identifier format.'),
      },
    ],
    warnings: [],
    duplicateCount: 1,
    isDuplicate: false,
    nicAssessment: {
      status: 'not_applicable',
      embeddedCode: null,
      candidateEditions: [],
      matches: [],
      explanation: 'Not applicable for unrecognised or blank inputs.',
    },
    rulesetVersion: RULESET_VERSION,
    datasetVersion: DATASET_VERSION,
    sourceIds: [],
    validatedAt,
  };
}

export function validateChunk(
  rows: Array<{ rowIndex: number; raw: string }>,
  mode: ValidationMode,
  validatedAt = new Date().toISOString(),
): ValidationResult[] {
  return rows.map((row) => validateOne(row.raw, row.rowIndex, mode, validatedAt));
}
