#!/usr/bin/env node
/**
 * Mobile GraphQL layout gate (ENG-131, ENG-230, ENG-496): every document lives in
 * `src/graphql/<api-module>/{queries,mutations,subscriptions,fragments}.graphql`, one folder per
 * module of `apps/api/src/modules`, each file holding only its kind of definition, and every
 * operation and fragment name is unique (codegen needs it). Fails on a `.graphql` / `.gql` file
 * anywhere else, an inline `graphql(...)` / `gql` document in a `.ts` / `.tsx` / `.js` file, an
 * import of a `.graphql` file or of `graphql/__generated__` (app code imports `@/graphql`), an `as`
 * alias on an `@/graphql` import, or an enum that codegen maps to `@repo/core` imported from
 * `@/graphql`.
 *
 * Usage: node scripts/check-graphql.mjs   (exits 1 on any finding)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { coreEnumNames } from '../../../scripts/codegen-core-enums.mjs';

const MOBILE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO_ROOT = resolve(MOBILE, '../..');
const SKIP_DIRS = new Set(['node_modules', '.expo', 'ios', 'android', 'dist']);
const CODE = /\.(ts|tsx|js|mjs)$/;
/** Enums codegen maps to `@repo/core` (ENG-547), computed like codegen.ts does. */
const CORE_ENUMS = new Set(coreEnumNames(MOBILE));
/** API modules a document folder may be named after (ENG-131): the domain modules, not `@core` and friends. */
const API_MODULES = new Set(
  readdirSync(join(REPO_ROOT, 'apps/api/src/modules'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('@'))
    .map((entry) => entry.name),
);
const KIND_FILE = {
  query: 'queries',
  mutation: 'mutations',
  subscription: 'subscriptions',
  fragment: 'fragments',
};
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
const DOCUMENT_HOME = /^src\/graphql\/([\w-]+)\/(queries|mutations|subscriptions|fragments)\.graphql$/;
const GRAPHQL_IMPORT = /import(?:\s+type)?\s*\{([^}]*)\}\s*from\s*'@\/graphql';/g;

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(join(dir, entry.name));
    } else yield join(dir, entry.name);
  }
}

const findings = [];
/** Where each operation / fragment name was defined, so a second definition is reported. */
const definedIn = new Map();
for (const file of walk(MOBILE)) {
  // POSIX separators so the checks also work on Windows (relative() returns backslashes there)
  const rel = relative(MOBILE, file).split(sep).join('/');
  const inGraphql = rel.startsWith('src/graphql/');
  if (/\.(graphql|gql)$/.test(rel)) {
    const place = DOCUMENT_HOME.exec(rel);
    if (!place || !API_MODULES.has(place[1])) {
      findings.push(
        `${rel}: GraphQL document outside src/graphql/<api-module>/{queries,mutations,subscriptions,fragments}.graphql`,
      );
      continue;
    }
    for (const m of readFileSync(file, 'utf8').matchAll(/^(query|mutation|subscription|fragment) (\w+)/gm)) {
      if (KIND_FILE[m[1]] !== place[2])
        findings.push(`${rel}: ${m[1]} ${m[2]} belongs in ${KIND_FILE[m[1]]}.graphql`);
      if (definedIn.has(m[2]))
        findings.push(`${rel}: ${m[1]} ${m[2]} is already defined in ${definedIn.get(m[2])}`);
      else definedIn.set(m[2], rel);
    }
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
    `check-mobile-graphql: ${findings.length} finding(s) (ENG-131, ENG-230, ENG-496)\n${findings.map((f) => `  apps/mobile/${f}`).join('\n')}`,
  );
  process.exit(1);
}
console.log('check-mobile-graphql: ok');
