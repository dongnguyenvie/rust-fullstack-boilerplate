#!/usr/bin/env node
/**
 * Spec lint (advisory): checks rule IDs in apps/specs/specs/heart-flint/*.md
 * against each other and against the code. See engineering.md 'Spec lint'.
 *
 * 1. Duplicate definitions: the same ID defined twice (exit 1).
 * 2. Citations of undefined IDs in apps/ + packages/ code and in spec text (advisory).
 * 3. Uncited IDs per prefix: defined but never cited anywhere (advisory; --verbose lists them).
 *
 * A rule is defined by a bold bullet `- **ACC-1** ...` or a table row whose first
 * cell is the ID (`| ADM-1 |` or `| **ADM-1** |`). Withdrawn stubs count as defined.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const SPEC_DIR = join(ROOT, 'apps/specs/specs/heart-flint');
const VERBOSE = process.argv.includes('--verbose');
const FALLBACK = [
  'ACC',
  'PRO',
  'DIS',
  'MAT',
  'CHA',
  'NTF',
  'MKT',
  'SAF',
  'MOD',
  'SUB',
  'APP',
  'ADM',
  'WEB',
  'ENG',
  'WSH',
];
// Not rule IDs even if a prefix ever collides with them.
const ALLOW = new Set([
  'SHA-1',
  'SHA-256',
  'SHA-512',
  'AES-256',
  'UTF-8',
  'UTF-16',
  'ISO-8601',
  'FNV-1',
  'RFC-3339',
]);
const CODE_EXT = /\.(ts|tsx|vue|prisma|graphql|js|mjs)$/;
const SKIP_DIR = /^(node_modules|dist|\.nuxt|\.output|\.expo|\.turbo|\.git)$|generated/;
const SKIP_FILE = /\.generated\.|\/graphql\/(graphql|gql)\.ts$/; // codegen output

const rel = (f) => relative(ROOT, f).replaceAll('\\', '/');
const specFiles = readdirSync(SPEC_DIR)
  .filter((f) => f.endsWith('.md'))
  .map((f) => join(SPEC_DIR, f));

// Prefixes from the spec map table in _index.md ("Rule prefix" column), plus the fallback list.
const prefixes = new Set();
const index = readFileSync(join(SPEC_DIR, '_index.md'), 'utf8').split('\n');
const head = index.findIndex((l) => /\|\s*Rule prefix\s*\|/.test(l));
if (head >= 0) {
  const col = index[head].split('|').findIndex((c) => c.trim() === 'Rule prefix');
  for (let i = head + 2; i < index.length && index[i].startsWith('|'); i++)
    for (const m of (index[i].split('|')[col] ?? '').matchAll(/`([A-Z]{2,4})`/g)) prefixes.add(m[1]);
}
for (const p of FALLBACK) prefixes.add(p);
const P = [...prefixes].join('|');
const ID = `(?:${P})-\\d+[a-z]?`;
const CITE = new RegExp(`\\b(${P})-(\\d+)([a-z]?)(?:\\s*(?:\\.\\.|–)\\s*(?:(?:${P})-)?(\\d+)\\b)?`, 'g');
const DEF = new RegExp(`^\\s*(?:[-*]\\s+\\*\\*(${ID})\\*\\*|\\|\\s*(?:\\*\\*)?(${ID})(?:\\*\\*)?\\s*\\|)`);

// 1. Definitions.
const defs = new Map(); // id -> [loc]
let withdrawn = 0;
for (const f of specFiles)
  readFileSync(f, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      const m = DEF.exec(line);
      if (!m) return;
      const id = m[1] ?? m[2];
      defs.set(id, [...(defs.get(id) ?? []), `${rel(f)}:${i + 1}`]);
      if (/withdrawn/i.test(line)) withdrawn++;
    });

// 2. Citations: expand ranges (CHA-30..32, CHA-30..CHA-32) to every ID in between.
// Range ends must exist; IDs inside a range only count as cited (gaps are not errors).
function* citations(line) {
  for (const m of line.matchAll(CITE)) {
    const [, p, a, sfx, b] = m;
    if (ALLOW.has(`${p}-${a}`)) continue;
    if (b && !sfx && +b > +a && +b - +a < 100)
      for (let n = +a; n <= +b; n++) yield [`${p}-${n}`, n === +a || n === +b];
    else yield [`${p}-${a}${sfx}`, true];
  }
}
const cited = new Set();
const undefinedCites = [];
const scan = (file, line, i, kind) => {
  for (const [id, mustExist] of citations(line)) {
    cited.add(id);
    if (mustExist && !defs.has(id)) undefinedCites.push(`${kind} ${rel(file)}:${i + 1}  ${id}`);
  }
};
function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIR.test(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (CODE_EXT.test(e.name) && !SKIP_FILE.test(rel(p)))
      readFileSync(p, 'utf8')
        .split('\n')
        .forEach((l, i) => scan(p, l, i, 'code'));
  }
}
walk(join(ROOT, 'apps'));
walk(join(ROOT, 'packages'));
for (const f of specFiles)
  readFileSync(f, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      const m = DEF.exec(line); // drop the defining ID itself, keep the rest of the line
      scan(f, m ? line.replace(m[1] ?? m[2], '') : line, i, 'spec');
    });

// Report.
const dups = [...defs].filter(([, locs]) => locs.length > 1);
console.log(
  `spec lint: ${defs.size} rules defined (${withdrawn} withdrawn), prefixes ${[...prefixes].join(' ')}\n`,
);
console.log(`1. Duplicate definitions: ${dups.length}`);
for (const [id, locs] of dups) console.log(`   ${id}  ${locs.join('  ')}`);
console.log(`\n2. Citations of undefined IDs: ${undefinedCites.length}`);
for (const u of undefinedCites) console.log(`   ${u}`);
console.log('\n3. Uncited IDs per prefix\n   prefix  uncited / defined');
for (const p of prefixes) {
  const ids = [...defs.keys()].filter((id) => id.startsWith(`${p}-`));
  if (!ids.length) continue;
  const unc = ids.filter((id) => !cited.has(id));
  console.log(`   ${p.padEnd(6)}  ${String(unc.length).padStart(4)} / ${ids.length}`);
  if (VERBOSE && unc.length) console.log(`           ${unc.join(' ')}`);
}
process.exit(dups.length ? 1 : 0);
