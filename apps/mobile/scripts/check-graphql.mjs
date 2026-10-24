#!/usr/bin/env node
/**
 * Mobile GraphQL layout gate (ENG-230, ENG-496): every document lives in a `.graphql` file in
 * `src/features/<feature>/graphql/` or, for app-wide infrastructure, `src/lib/graphql/documents/`
 * (no subfolders). Fails on a `.graphql` / `.gql` file anywhere else, an inline
 * `graphql(...)` / `gql` document in a `.ts` / `.tsx` / `.js` file, an import of a `.graphql`
 * file or of `graphql/__generated__` (app code imports `@/graphql`), an `as` alias on an
 * `@/graphql` import, or an enum that codegen maps to `@repo/core` imported from `@/graphql`.
 *
 * Usage: node scripts/check-graphql.mjs   (exits 1 on any finding)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const MOBILE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['node_modules', '.expo', 'ios', 'android', 'dist']);
const CODE = /\.(ts|tsx|js|mjs)$/;
const CORE_ENUMS = new Set(
  readFileSync(join(MOBILE, 'codegen.ts'), 'utf8')
    .match(/const CORE_ENUMS = \[([\s\S]*?)\]/)[1]
    .match(/'(\w+)'/g)
    .map((s) => s.slice(1, -1)),
);
const INLINE = [
  { re: /\bgql\s*`/, what: 'inline gql`` document' },
  { re: /\bgraphql\s*\(\s*[`'"]/, what: 'inline graphql(...) document' },
  { re: /from\s+['"][^'"]+\.(graphql|gql)['"]/, what: 'import of a .graphql file' },
  {
    re: /from\s+['"][^'"]*graphql\/__generated__[^'"]*['"]/,
    what: 'import of graphql/__generated__ (use @/graphql)',
  },
  { re: /from\s+['"]@\/graphql\/graphql['"]/, what: 'import of @/graphql/graphql (use @/graphql)' },
];
const DOCUMENT_HOME = /^src\/(features\/[^/]+\/graphql|lib\/graphql\/documents)\/[^/]+\.graphql$/;
const GRAPHQL_IMPORT = /import(?:\s+type)?\s*\{([^}]*)\}\s*from\s*'@\/graphql';/g;

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(join(dir, entry.name));
    } else yield join(dir, entry.name);
  }
}

const findings = [];
for (const file of walk(MOBILE)) {
  // POSIX separators so the checks also work on Windows (relative() returns backslashes there)
  const rel = relative(MOBILE, file).split(sep).join('/');
  const inGraphql = rel.startsWith('src/graphql/');
  if (/\.(graphql|gql)$/.test(rel)) {
    if (!DOCUMENT_HOME.test(rel))
      findings.push(
        `${rel}: GraphQL document outside src/features/<feature>/graphql/ or src/lib/graphql/documents/`,
      );
    continue;
  }
  if (!CODE.test(rel) || inGraphql || rel === 'codegen.ts' || rel.startsWith('scripts/')) continue;
  const src = readFileSync(file, 'utf8');
  src.split('\n').forEach((line, i) => {
    for (const { re, what } of INLINE) if (re.test(line)) findings.push(`${rel}:${i + 1}: ${what}`);
  });
  for (const m of src.matchAll(GRAPHQL_IMPORT)) {
    const line = src.slice(0, m.index).split('\n').length;
    for (const item of m[1]
      .split(',')
      .map((s) => s.trim().replace(/^type\s+/, ''))
      .filter(Boolean)) {
      if (/\sas\s/.test(item))
        findings.push(
          `${rel}:${line}: aliased import "${item}" from @/graphql (documents end in Document, so no alias is needed)`,
        );
      if (CORE_ENUMS.has(item.split(/\s/)[0]))
        findings.push(`${rel}:${line}: enum ${item} from @/graphql (import it from @repo/core, ENG-104)`);
    }
  }
}

if (findings.length) {
  console.error(
    `check-mobile-graphql: ${findings.length} finding(s) (ENG-230, ENG-496)\n${findings.map((f) => `  apps/mobile/${f}`).join('\n')}`,
  );
  process.exit(1);
}
console.log('check-mobile-graphql: ok');
