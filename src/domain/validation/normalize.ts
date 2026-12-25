import type { ValidationMode } from '@/domain/types';

export interface NormalizationResult {
  originalInput: string;
  normalizedInput: string;
  hadSurroundingWhitespace: boolean;
  hadLowercase: boolean;
}

/**
 * Normalise an identifier strictly according to validation mode.
 * - Strict mode: no mutation whatsoever.
 * - Lenient mode: trims surrounding whitespace and uppercases ASCII letters only.
 *   Never alters internal characters, spaces, or separators.
 */
export function normalizeInput(raw: string, mode: ValidationMode): NormalizationResult {
  const originalInput = raw;
  const trimmed = raw.trim();
  const hadSurroundingWhitespace = trimmed !== raw;
  const upper = trimmed.toUpperCase();
  const hadLowercase = /[a-z]/.test(trimmed);

  if (mode === 'strict') {
    return {
      originalInput,
      normalizedInput: raw,
      hadSurroundingWhitespace,
      hadLowercase,
    };
  }

  return {
    originalInput,
    normalizedInput: upper,
    hadSurroundingWhitespace,
    hadLowercase,
  };
}
