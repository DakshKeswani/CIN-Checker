export interface ColumnSuggestion {
  columnIndex: number;
  columnName: string;
  score: number;
  reason: string;
}

const HEADER_KEYWORDS = [
  { re: /\bcin\b|\bcorporate\s*id/i, weight: 60, label: 'Header mentions CIN / Corporate ID' },
  { re: /\bllpin\b|\bllp\s*id/i, weight: 60, label: 'Header mentions LLPIN / LLP ID' },
  { re: /cin.*llpin|llpin.*cin|identifier|reg(istration)?\s*(no|num|number)/i, weight: 45, label: 'Header suggests corporate identifier' },
];

const CIN_LIKE_RE = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/i;
const LLPIN_LIKE_RE = /^[A-Z]{3}-[0-9]{4}$/i;

export function suggestIdentifierColumns(
  headers: string[],
  sampleRows: string[][],
): ColumnSuggestion[] {
  const suggestions: ColumnSuggestion[] = headers.map((name, idx) => {
    let score = 0;
    const reasons: string[] = [];

    for (const kw of HEADER_KEYWORDS) {
      if (kw.re.test(name)) {
        score += kw.weight;
        reasons.push(kw.label);
        break;
      }
    }

    const values = sampleRows
      .map((r) => (r[idx] ?? '').trim())
      .filter((v) => v.length > 0);

    if (values.length > 0) {
      const hits = values.filter((v) => CIN_LIKE_RE.test(v) || LLPIN_LIKE_RE.test(v)).length;
      const ratio = hits / values.length;
      if (ratio > 0) {
        const pts = Math.round(ratio * 40);
        score += pts;
        reasons.push(`${Math.round(ratio * 100)}% of sampled values match CIN/LLPIN pattern`);
      }
    }

    return {
      columnIndex: idx,
      columnName: name || `Column ${idx + 1}`,
      score,
      reason: reasons.join(' · ') || 'No strong identifier pattern detected',
    };
  });

  return suggestions.sort((a, b) => b.score - a.score);
}
