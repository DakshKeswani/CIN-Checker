import { describe, expect, it } from 'vitest';
import { validateOne, validateChunk } from '@/domain/validation/engine';
import { sanitizeCsvCell } from '@/domain/export/sanitize';
import { suggestIdentifierColumns } from '@/domain/import/columnSuggester';

describe('CIN Validation', () => {
  it('validates the illustrative CIN example U74999AN1988SGC000028 structurally', () => {
    const res = validateOne('U74999AN1988SGC000028', 0, 'strict');
    expect(res.identifierType).toBe('CIN');
    expect(res.category).toBe('valid');
    expect(res.errors).toHaveLength(0);
    expect(res.components).toHaveLength(6);
    expect(res.components.find((c) => c.key === 'listingStatus')?.decodedLabel).toBe('Unlisted Company');
    expect(res.components.find((c) => c.key === 'companyClassification')?.decodedLabel).toBe('State Government Company');
    expect(res.components.find((c) => c.key === 'incorporationYear')?.decodedLabel).toBe('Year 1988');
  });

  it('reports multiple simultaneous component errors on a malformed CIN', () => {
    const res = validateOne('X12A45ZZ1800XYZ12AB56', 0, 'strict');
    expect(res.identifierType).toBe('CIN');
    expect(res.category).toBe('invalid');
    const codes = res.errors.map((e) => e.code);
    expect(codes).toContain('CIN_INVALID_LISTING_STATUS');
    expect(codes).toContain('CIN_INVALID_INDUSTRY_CODE');
    expect(codes).toContain('CIN_UNKNOWN_JURISDICTION_TOKEN');
    expect(codes).toContain('CIN_YEAR_OUT_OF_RANGE');
    expect(codes).toContain('CIN_UNKNOWN_CLASSIFICATION');
    expect(codes).toContain('CIN_INVALID_REGISTRATION_NUMBER');
  });

  it('rejects lowercase and surrounding whitespace in strict mode, normalizes in lenient mode', () => {
    const raw = '  u74999an1988sgc000028  ';
    const strict = validateOne(raw, 0, 'strict');
    expect(strict.category).toBe('invalid');
    expect(strict.errors.some((e) => e.code === 'CIN_SURROUNDING_WHITESPACE')).toBe(true);
    expect(strict.errors.some((e) => e.code === 'CIN_LOWERCASE_CHARACTERS')).toBe(true);

    const lenient = validateOne(raw, 0, 'lenient');
    expect(lenient.category).toBe('valid');
    expect(lenient.originalInput).toBe(raw);
    expect(lenient.normalizedInput).toBe('U74999AN1988SGC000028');
    expect(lenient.warnings.some((w) => w.code === 'NORMALIZED_WHITESPACE')).toBe(true);
    expect(lenient.warnings.some((w) => w.code === 'NORMALIZED_CASE')).toBe(true);
  });

  it('warns on multi-ROC states and legacy jurisdiction tokens', () => {
    const mh = validateOne('L17110MH1973PLC019786', 0, 'strict');
    expect(mh.category).toBe('valid');
    expect(mh.warnings.some((w) => w.code === 'CIN_MULTI_ROC_STATE')).toBe(true);

    const orLegacy = validateOne('U74999OR1995PTC001234', 0, 'strict');
    expect(orLegacy.category).toBe('valid');
    expect(orLegacy.warnings.some((w) => w.code === 'CIN_LEGACY_JURISDICTION_TOKEN')).toBe(true);
  });

  it('warns on OPC incorporation year anomaly before 2014', () => {
    const res = validateOne('U74999DL2010OPC000123', 0, 'strict');
    expect(res.category).toBe('valid');
    expect(res.warnings.some((w) => w.code === 'CIN_CLASSIFICATION_YEAR_ANOMALY')).toBe(true);
  });

  it('classifies short alphanumeric CIN as incomplete', () => {
    const res = validateOne('U74999MH2020PTC', 0, 'strict');
    expect(res.identifierType).toBe('CIN');
    expect(res.category).toBe('incomplete');
  });

  it('does not invent NIC meaning for unbundled codes and marks ambiguous multi-edition codes', () => {
    const unbundled = validateOne('U99999DL2020PTC000001', 0, 'strict');
    expect(unbundled.nicAssessment.status).toBe('no_match');

    const ambiguous = validateOne('U74999AN1988SGC000028', 0, 'strict');
    expect(['ambiguous', 'unverified']).toContain(ambiguous.nicAssessment.status);
  });
});

describe('LLPIN Validation', () => {
  it('validates canonical ABC-1733 as valid LLPIN and flags non-decodable attributes', () => {
    const res = validateOne('ABC-1733', 0, 'strict');
    expect(res.identifierType).toBe('LLPIN');
    expect(res.category).toBe('valid');
    expect(res.errors).toHaveLength(0);
    expect(res.nicAssessment.status).toBe('not_applicable');
    expect(res.warnings.some((w) => w.code === 'LLPIN_NON_DECODABLE_ATTRIBUTES')).toBe(true);
  });

  it('identifies missing hyphen on ABC1733 in both strict and lenient modes', () => {
    for (const mode of ['strict', 'lenient'] as const) {
      const res = validateOne('ABC1733', 0, mode);
      expect(res.identifierType).toBe('LLPIN');
      expect(res.category).toBe('invalid');
      expect(res.errors.some((e) => e.code === 'LLPIN_MISSING_HYPHEN')).toBe(true);
    }
  });
});

describe('Unrelated Identifier Guardrails', () => {
  it('does not classify FCIN, PAN, GSTIN, or blank strings as valid CIN/LLPIN', () => {
    expect(validateOne('F01234', 0, 'strict').identifierType).toBe('UNKNOWN');
    expect(validateOne('ABCDE1234F', 0, 'strict').identifierType).toBe('UNKNOWN');
    expect(validateOne('27ABCDE1234F1Z5', 0, 'strict').identifierType).toBe('UNKNOWN');
    expect(validateOne('', 0, 'strict').category).toBe('incomplete');
    expect(validateOne('   ', 0, 'strict').category).toBe('incomplete');
  });
});

describe('CSV Formula Injection Sanitization', () => {
  it('neutralizes cells starting with formula triggers', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvCell('-2+3')).toBe("'-2+3");
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvCell('U74999AN1988SGC000028')).toBe('U74999AN1988SGC000028');
  });
});

describe('Column Suggester', () => {
  it('prioritizes CIN/LLPIN column over name and city columns', () => {
    const suggestions = suggestIdentifierColumns(
      ['Company Name', 'Corporate ID (CIN)', 'City'],
      [
        ['Example Corp', 'U74999AN1988SGC000028', 'Port Blair'],
        ['Demo LLP', 'ABC-1733', 'Mumbai'],
      ],
    );
    expect(suggestions[0].columnIndex).toBe(1);
    expect(suggestions[0].score).toBeGreaterThan(suggestions[1].score);
  });
});

describe('50,000-row Engine Performance', () => {
  it('validates 50,000 mixed identifiers well under the 10s target', () => {
    const samples = [
      'U74999AN1988SGC000028',
      'L17110MH1973PLC019786',
      'ABC-1733',
      'ABC1733',
      'F01234',
    ];
    const rows = Array.from({ length: 50_000 }, (_, i) => ({
      rowIndex: i,
      raw: samples[i % samples.length],
    }));
    const start = performance.now();
    const out = validateChunk(rows, 'lenient');
    const elapsedMs = performance.now() - start;
    expect(out).toHaveLength(50_000);
    expect(elapsedMs).toBeLessThan(10_000);
  });
});
