import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const refRoot = path.resolve(process.cwd(), 'reference-data');
const outPath = path.join(refRoot, 'manifest.json');

function walk(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full));
    } else if (entry.name.endsWith('.json') && entry.name !== 'manifest.json') {
      results.push(full);
    }
  }
  return results.sort();
}

function countVerification(obj, summary) {
  if (Array.isArray(obj)) {
    for (const item of obj) countVerification(item, summary);
    return;
  }
  if (obj && typeof obj === 'object') {
    if (typeof obj.verificationStatus === 'string' && obj.verificationStatus in summary) {
      summary[obj.verificationStatus] += 1;
    }
    for (const val of Object.values(obj)) {
      countVerification(val, summary);
    }
  }
}

const files = walk(refRoot).map((filePath) => {
  const raw = fs.readFileSync(filePath);
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
  const parsed = JSON.parse(raw.toString('utf8'));
  const verificationSummary = {
    verified: 0,
    partially_verified: 0,
    unverified: 0,
    deprecated: 0,
  };
  countVerification(parsed, verificationSummary);
  const recordCount = Array.isArray(parsed)
    ? parsed.length
    : Array.isArray(parsed.entries)
      ? parsed.entries.length
      : Array.isArray(parsed.mappings)
        ? parsed.mappings.length
        : 1;
  return {
    path: path.relative(refRoot, filePath).replaceAll('\\', '/'),
    recordCount,
    sha256,
    verificationSummary,
  };
});

const manifest = {
  datasetVersion: '1.0.0',
  rulesetVersion: '1.0.0',
  generatedAt: '2026-12-26T00:00:00Z',
  files,
};

fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`Generated ${outPath} with ${files.length} files.`);
