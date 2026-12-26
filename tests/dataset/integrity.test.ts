import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  CLASSIFICATIONS_LIST,
  JURISDICTION_TOKENS_LIST,
  RD_OFFICES_LIST,
  REFERENCE_MANIFEST,
  ROC_JURISDICTION_MAP,
  ROC_OFFICES_LIST,
  SOURCE_REGISTER,
  STATES_UTS_LIST,
} from '@/domain/reference/loader';

const refRoot = path.resolve(process.cwd(), 'reference-data');

describe('Reference Data Repository Integrity', () => {
  it('matches SHA-256 hashes recorded in manifest.json for every bundled dataset file', () => {
    expect(REFERENCE_MANIFEST.files.length).toBeGreaterThanOrEqual(15);
    for (const file of REFERENCE_MANIFEST.files) {
      const fullPath = path.join(refRoot, file.path);
      expect(fs.existsSync(fullPath), `Missing ${file.path}`).toBe(true);
      const raw = fs.readFileSync(fullPath);
      const digest = crypto.createHash('sha256').update(raw).digest('hex');
      expect(digest, `Hash mismatch on ${file.path}`).toBe(file.sha256);
    }
  });

  it('maintains referential integrity across states, jurisdiction tokens, and ROC offices', () => {
    const stateIds = new Set(STATES_UTS_LIST.map((s) => s.stateUtId));
    const rocCodes = new Set(ROC_OFFICES_LIST.map((r) => r.rocCode));
    const sourceIds = new Set(SOURCE_REGISTER.map((s) => s.sourceId));

    expect(STATES_UTS_LIST.filter((s) => s.kind === 'state')).toHaveLength(28);
    expect(STATES_UTS_LIST.filter((s) => s.kind === 'union_territory')).toHaveLength(8);
    expect(JURISDICTION_TOKENS_LIST).toHaveLength(47);
    const expectedTokens = [
      'AN', 'AP', 'AR', 'AS', 'BR', 'CH', 'CT', 'DN', 'DD', 'DL', 'GA', 'GJ', 'HR', 'HP', 'JK',
      'JH', 'KA', 'KL', 'LH', 'LD', 'MP', 'MH', 'MN', 'ML', 'MZ', 'NL', 'OD', 'PY', 'PB', 'RJ',
      'SK', 'TN', 'TS', 'TR', 'UP', 'UT', 'WB',
      'DC', 'MR', 'ME', 'PN', 'TZ', 'UW', 'WR', 'OR', 'TG', 'UR',
    ];
    const actualTokens = new Set(JURISDICTION_TOKENS_LIST.map((t) => t.token));
    for (const tok of expectedTokens) {
      expect(actualTokens.has(tok), `Missing required CIN token ${tok}`).toBe(true);
    }
    expect(ROC_OFFICES_LIST).toHaveLength(31);
    expect(RD_OFFICES_LIST).toHaveLength(10);

    const rdCodes = new Set(RD_OFFICES_LIST.map((r) => r.rdCode));
    for (const roc of ROC_OFFICES_LIST) {
      if (roc.rdCode) {
        expect(rdCodes.has(roc.rdCode), `Unknown rdCode ${roc.rdCode} on ROC ${roc.rocCode}`).toBe(true);
      }
    }
    for (const rd of RD_OFFICES_LIST) {
      for (const code of rd.rocCodes) {
        expect(rocCodes.has(code), `Unknown rocCode ${code} on RD ${rd.rdCode}`).toBe(true);
      }
    }

    for (const token of JURISDICTION_TOKENS_LIST) {
      expect(stateIds.has(token.stateUtId), `Unknown stateUtId on token ${token.token}`).toBe(true);
      expect(sourceIds.has(token.provenance.sourceId), `Unknown sourceId on token ${token.token}`).toBe(true);
    }

    for (const link of ROC_JURISDICTION_MAP) {
      expect(rocCodes.has(link.rocCode), `Unknown rocCode ${link.rocCode}`).toBe(true);
      expect(stateIds.has(link.stateUtId), `Unknown stateUtId ${link.stateUtId}`).toBe(true);
    }

    for (const cls of CLASSIFICATIONS_LIST) {
      expect(sourceIds.has(cls.provenance.sourceId), `Unknown sourceId on class ${cls.code}`).toBe(true);
      if (cls.provenance.verificationStatus === 'verified') {
        expect(cls.provenance.verifiedAt, `Verified class ${cls.code} missing verifiedAt`).toBeTruthy();
      }
    }
  });
});
