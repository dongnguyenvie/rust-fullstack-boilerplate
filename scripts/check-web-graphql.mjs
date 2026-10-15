#!/usr/bin/env node
/**
 * Web GraphQL layout gate (ENG-131): every document lives in a `.graphql` file
 * under `apps/web/graphql/<group>/`. Fails on a `.graphql` / `.gql` file
 * anywhere else in `apps/web`, an inline `graphql(...)` / `gql` document in a
 * `.ts` / `.vue` / `.js` / `.mjs` file, or an import of a `.graphql` file or of
 * `graphql/__generated__` from outside `apps/web/graphql/` (app code imports `~/graphql`).
 * ENG-386: a `.vue` file (page, layout, component) never imports a `*Document`;
 * it calls a module composable that runs the operation.
 *
 * Usage: node scripts/check-web-graphql.mjs   (exits 1 on any finding)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WEB = join(REPO_ROOT, 'apps/web');
const SKIP_DIRS = new Set(['node_modules', '.nuxt', '.output', '.data', '.nitro', '.cache', 'dist']);
const CODE = /\.(ts|vue|js|mjs)$/;
const INLINE = [
  { re: /\bgql\s*`/, what: 'inline gql`` document' },
  { re: /\bgraphql\s*\(\s*[`'"]/, what: 'inline graphql(...) document' },
  { re: /from\s+['"][^'"]+\.(graphql|gql)['"]/, what: 'import of a .graphql file' },
  { re: /from\s+['"][^'"]*graphql\/__generated__[^'"]*['"]/, what: 'import of graphql/__generated__ (use ~/graphql)' },
];

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(join(dir, entry.name));
    } else yield join(dir, entry.name);
  }
}

const findings = [];
for (const file of walk(WEB)) {
  // POSIX separators so the checks also work on Windows (relative() returns backslashes there)
  const rel = relative(WEB, file).split(sep).join('/');
  const inGraphql = rel.startsWith('graphql/');
  if (/\.(graphql|gql)$/.test(rel)) {
    if (!inGraphql || rel.startsWith('graphql/__generated__/')) findings.push(`${rel}: GraphQL document outside apps/web/graphql/<group>/`);
    continue;
  }
  if (!CODE.test(rel) || inGraphql || rel === 'codegen.ts') continue;
  const source = readFileSync(file, 'utf8');
  source.split('\n').forEach((line, i) => {
    for (const { re, what } of INLINE) if (re.test(line)) findings.push(`${rel}:${i + 1}: ${what}`);
  });
  if (rel.endsWith('.vue')) {
    for (const m of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]~\/graphql['"]/g)) {
      const documents = m[1].split(',').map((part) => part.trim()).filter((name) => /Document$/.test(name));
      if (documents.length) findings.push(`${rel}: imports ${documents.join(', ')} (ENG-386: run it in a module composable)`);
    }
  }
}

if (findings.length) {
  console.error(`check-web-graphql: ${findings.length} finding(s) (ENG-131, ENG-386)\n${findings.map((f) => `  apps/web/${f}`).join('\n')}`);
  process.exit(1);
}
console.log('check-web-graphql: ok');
