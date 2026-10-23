#!/usr/bin/env node
/**
 * Web GraphQL layout gate (ENG-131): every document lives in a `.graphql` file
 * in `apps/web/app/features/<feature>/graphql/` or `apps/web/app/core/graphql/documents/`.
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
for (const file of walk(WEB)) {
  // POSIX separators so the checks also work on Windows (relative() returns backslashes there)
  const rel = relative(WEB, file).split(sep).join('/');
  const inGraphql = rel.startsWith('app/graphql/');
  if (/\.(graphql|gql)$/.test(rel)) {
    if (!/^app\/(features\/[\w-]+\/graphql|core\/graphql\/documents)\/[\w-]+\.graphql$/.test(rel))
      findings.push(
        `${rel}: GraphQL document outside features/<feature>/graphql/ or core/graphql/documents/`,
      );
    continue;
  }
  if (!CODE.test(rel) || inGraphql || rel === 'codegen.ts') continue;
  const source = readFileSync(file, 'utf8');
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

if (findings.length) {
  console.error(
    `check-web-graphql: ${findings.length} finding(s) (ENG-131, ENG-386, ENG-431..433)\n${findings.map((f) => `  apps/web/${f}`).join('\n')}`,
  );
  process.exit(1);
}
console.log('check-web-graphql: ok');
