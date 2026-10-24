#!/usr/bin/env node
/**
 * Web GraphQL layout gate (ENG-131): every document lives in
 * `apps/web/app/graphql/<api-module>/{queries,mutations,subscriptions,fragments}.graphql`, one folder per
 * module of `apps/api/src/modules`, each file holding only its kind of definition, and every operation
 * (its `*Document`) and fragment is used somewhere outside `app/graphql/`.
 * Fails on a `.graphql` / `.gql` file anywhere else in `apps/web`, an inline `graphql(...)` / `gql` document in a
 * `.ts` / `.vue` / `.js` / `.mjs` file, or an import of a `.graphql` file or of
 * `graphql/__generated__` from outside `apps/web/app/graphql/` (app code imports `~/graphql`).
 * ENG-386: a `.vue` file (page, layout, component) never imports a `*Document`;
 * it calls a module composable that runs the operation.
 * ENG-431..433 (one transport per context): no `villus` import in a `.vue` file,
 * `getActiveClient` only in `useGraphQLClient`, no type arguments on
 * `executeQuery` / `executeMutation`, `adminRequest` only in `app/features/admin*`,
 * `print()` only in `app/core/graphql/post-graphql.ts`, `resolveApiUrls` only in
 * `useApiConfig` and the server `callApi`, and no `cachePolicy` anywhere. A
 * composable never returns `load` / `reload` / `fetch` / `execute` / `loadOlder`
 * (it exposes `refresh()`, `loadMore()`, `refresh<What>()`, ENG-433).
 *
 * Usage: node scripts/check-web-graphql.mjs [--allow-unused]   (exits 1 on any finding; `--allow-unused`
 * skips the unused-document rule, for `pnpm gen:check`, whose sample documents nothing runs)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WEB = join(REPO_ROOT, 'apps/web');
const SKIP_DIRS = new Set(['node_modules', '.nuxt', '.output', '.data', '.nitro', '.cache', 'dist']);
const CODE = /\.(ts|vue|js|mjs)$/;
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
    what: 'import of graphql/__generated__ (use ~/graphql)',
  },
];

/** ENG-431..433: `allow` lists the files (or path prefixes) where the pattern belongs. */
const TRANSPORT = [
  {
    re: /\bgetActiveClient\b/,
    allow: ['app/core/graphql/composables/use-graphql-client.ts'],
    what: 'getActiveClient (use useGraphQLClient(), ENG-431)',
  },
  {
    re: /\.execute(Query|Mutation)\s*</,
    allow: [],
    what: 'type arguments on executeQuery/executeMutation (the document carries them, ENG-431)',
  },
  {
    re: /\badminRequest\s*\(/,
    allow: ['app/features/admin'],
    what: 'adminRequest outside features/admin* (ENG-431)',
  },
  {
    re: /\bprint\s*\(/,
    allow: ['app/core/graphql/post-graphql.ts'],
    what: 'print() of a document outside postGraphQL (ENG-431)',
  },
  {
    re: /\bresolveApiUrls\b/,
    allow: [
      'app/core/graphql/api-url.ts',
      'app/core/graphql/composables/use-api-config.ts',
      'app/core/session/server/session-api.ts',
    ],
    what: 'resolveApiUrls (browser code uses useApiConfig(), ENG-432)',
  },
  { re: /\bcachePolicy\b/, allow: [], what: 'cachePolicy (the client has no cache, ENG-433)' },
];
/** ENG-433: refetch verbs a composable's returned object must not carry. */
const REFETCH_VERBS = new Set(['load', 'reload', 'fetch', 'refetch', 'execute', 'loadOlder', 'loadNewer']);

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(join(dir, entry.name));
    } else yield join(dir, entry.name);
  }
}

const findings = [];
/** Definitions found in documents and the code that may use them, for the unused check below. */
const definitions = [];
const sources = [];
for (const file of walk(WEB)) {
  // POSIX separators so the checks also work on Windows (relative() returns backslashes there)
  const rel = relative(WEB, file).split(sep).join('/');
  const inGraphql = rel.startsWith('app/graphql/');
  if (/\.(graphql|gql)$/.test(rel)) {
    const place = /^app\/graphql\/([\w-]+)\/(queries|mutations|subscriptions|fragments)\.graphql$/.exec(rel);
    if (!place || !API_MODULES.has(place[1])) {
      findings.push(
        `${rel}: GraphQL document outside app/graphql/<api-module>/{queries,mutations,subscriptions,fragments}.graphql`,
      );
      continue;
    }
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/^(query|mutation|subscription|fragment) (\w+)/gm)) {
      if (KIND_FILE[m[1]] !== place[2])
        findings.push(`${rel}: ${m[1]} ${m[2]} belongs in ${KIND_FILE[m[1]]}.graphql`);
      definitions.push({ rel, kind: m[1], name: m[2] });
    }
    sources.push(text);
    continue;
  }
  if (!CODE.test(rel) || inGraphql || rel === 'codegen.ts') continue;
  const source = readFileSync(file, 'utf8');
  sources.push(source);
  source.split('\n').forEach((line, i) => {
    for (const { re, what } of INLINE) if (re.test(line)) findings.push(`${rel}:${i + 1}: ${what}`);
  });
  source.split('\n').forEach((line, i) => {
    if (/^\s*(\*|\/\/)/.test(line)) return;
    for (const { re, allow, what } of TRANSPORT) {
      if (re.test(line) && !allow.some((path) => rel.startsWith(path)))
        findings.push(`${rel}:${i + 1}: ${what}`);
    }
  });
  if (/\/composables\/use-[\w-]+\.ts$/.test(rel)) {
    const start = source.lastIndexOf('\n  return {');
    if (start >= 0) {
      const body = source.slice(start + '\n  return {'.length, source.indexOf('};', start));
      for (const m of body.matchAll(/(?:^|[{,\s])(\w+)\s*(?=[,:}\n]|$)/g)) {
        if (REFETCH_VERBS.has(m[1]))
          findings.push(`${rel}: returns \`${m[1]}\` (ENG-433: refresh() / loadMore() / refresh<What>())`);
      }
    }
  }
  if (rel.endsWith('.vue')) {
    if (/from\s+['"]villus['"]/.test(source))
      findings.push(`${rel}: imports villus (ENG-431: run it in a module composable)`);
    for (const m of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]~\/graphql['"]/g)) {
      const documents = m[1]
        .split(',')
        .map((part) => part.trim())
        .filter((name) => /Document$/.test(name));
      if (documents.length)
        findings.push(`${rel}: imports ${documents.join(', ')} (ENG-386: run it in a module composable)`);
    }
  }
}

// ENG-131: a document nobody runs is dead API surface. An operation is used when its `<Name>Document`
// appears in code; a fragment when another document spreads it or code names its `<Name>Fragment` type.
const used = sources.join('\n');
for (const { rel, kind, name } of process.argv.includes('--allow-unused') ? [] : definitions) {
  const ref =
    kind === 'fragment'
      ? new RegExp(`\\.\\.\\.${name}\\b|\\b${name}Fragment\\b`)
      : new RegExp(`\\b${name}Document\\b`);
  if (!ref.test(used)) findings.push(`${rel}: ${kind} ${name} is not used (delete it)`);
}

if (findings.length) {
  console.error(
    `check-web-graphql: ${findings.length} finding(s) (ENG-131, ENG-386, ENG-431..433)\n${findings.map((f) => `  apps/web/${f}`).join('\n')}`,
  );
  process.exit(1);
}
console.log('check-web-graphql: ok');
