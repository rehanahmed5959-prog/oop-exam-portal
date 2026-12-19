// Validates every curated question with the real compiler. Usage:
//   node scripts/validate-bank.js [--only ID[,ID]] [--json report.json]
// Writes src/bank/validation-manifest.json (content hash + result per question). The server trusts a
// curated question only if its current content hash matches a passing entry; anything else is re-validated.
import fs from 'node:fs';
import { contentHash } from '../src/bank/hash.js';
import { CURATED } from '../src/bank/index.js';
import { validateQuestion } from '../src/bank/validator.js';
import { createLocalRunner } from '../src/runner/local.js';

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const runner = createLocalRunner();
const ids = new Set();
let failed = 0;
const report = [];
const started = Date.now();
for (const q of CURATED) {
  if (ids.has(q.id)) { console.log(`✗ ${q.id}: duplicate id`); failed++; continue; }
  ids.add(q.id);
  if (only && !only.includes(q.id)) continue;
  const v = await validateQuestion(q, { runner, existing: CURATED.filter((x) => x.id !== q.id).map((x) => ({ id: x.id, data: x })) });
  report.push({ id: q.id, kind: q.kind, ok: v.ok, errors: v.errors, warnings: v.warnings, hash: await contentHash(q), validatedAt: v.validatedAt, checks: v.checks });
  if (v.ok) console.log(`✓ ${q.id} (${q.kind}, ${q.marks} marks)${v.warnings.length ? '  ⚠ ' + v.warnings.join(' | ') : ''}`);
  else { failed++; console.log(`✗ ${q.id}\n   - ${v.errors.join('\n   - ')}`); }
}
const byKind = {};
for (const q of CURATED) byKind[q.kind] = (byKind[q.kind] || 0) + 1;
console.log(`\n${report.length - failed}/${report.length} valid in ${((Date.now() - started) / 1000).toFixed(1)}s. Bank: ${JSON.stringify(byKind)}`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(report, null, 2));
const manifestPath = new URL('../src/bank/validation-manifest.json', import.meta.url);
let manifest = { questions: {} };
try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch {}
const live = new Set(CURATED.map((q) => q.id));
for (const id of Object.keys(manifest.questions)) if (!live.has(id)) delete manifest.questions[id];
for (const r of report) {
  if (r.ok) manifest.questions[r.id] = { hash: r.hash, validatedAt: r.validatedAt, warnings: r.warnings, checks: r.checks.map((c) => c.name) };
  else delete manifest.questions[r.id];
}
manifest.generatedAt = new Date().toISOString();
manifest.validator = 'scripts/validate-bank.js with the local g++ runner (real compilation and execution)';
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1) + '\n');
console.log(`Manifest: ${Object.keys(manifest.questions).length} validated entries -> src/bank/validation-manifest.json`);
process.exit(failed ? 1 : 0);
