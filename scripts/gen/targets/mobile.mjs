/**
 * Mobile targets (engineering.md *Mobile structure*, ENG-490..498; ENG-108, ENG-111, ENG-496).
 * Routes in `apps/mobile/app/` stay thin; screens and messages live in the feature, documents in
 * `src/graphql/<api-module>/` as on web.
 */
import { addGraphqlDocument } from '../lib/graphql-doc.mjs';
import {
  hasGeneratedDocument,
  operationParams,
  payloadValue,
  readClientOperation,
} from '../lib/client-op.mjs';
import { appendLine, insertInBlock, viPlaceholder } from '../lib/edit.mjs';
import { GenError, KEBAB, assertName, camel, pascal, sentence, singular } from '../lib/names.mjs';

const MOBILE = 'apps/mobile';
const FEATURES = `${MOBILE}/src/features`;
const ROUTES_FILE = `${MOBILE}/src/core/navigation/routes.ts`;
const I18N_MERGE = { en: `${MOBILE}/src/i18n/en.ts`, vi: `${MOBILE}/src/i18n/vi.ts` };

const GRAPHQL_DIR = `${MOBILE}/src/graphql`;

const featureDir = (name) => `${FEATURES}/${name}`;

/** Adds `key: value` as the last property of the `export const <lang> = { … }` literal. */
function addMessage(plan, rel, lang, key, valueSource) {
  plan.edit(rel, (text) => {
    if (new RegExp(`^  ${key}:`, 'm').test(text)) {
      plan.warn(`${rel} already has "${key}", kept`);
      return text;
    }
    return insertInBlock(
      text,
      new RegExp(`export const ${lang}(: typeof en)? = \\{`),
      `${key}: ${valueSource},`,
    );
  });
}

// ---------------------------------------------------------------- feature

/**
 * A feature folder: barrel and `i18n/en.ts` + `vi.ts` merged in `src/i18n` (ENG-493, ENG-494).
 * `screens/`, `components/` and `hooks/` appear when a file is written into them (ENG-376).
 */
export function mobileFeature(plan, [name], flags) {
  assertName('feature name', name, KEBAB, 'badges');
  const dir = featureDir(name);
  if (plan.exists(`${dir}/index.ts`)) throw new GenError(`${dir} already exists; nothing written`);
  const ns = camel(name);
  const title = flags.title ?? sentence(name);
  plan.create(
    `${dir}/index.ts`,
    `// Public API of the ${name} feature (ENG-378): screens for routes, hooks other features use.\nexport {};\n`,
  );
  plan.create(`${dir}/i18n/en.ts`, `export const en = {\n  title: ${JSON.stringify(title)},\n};\n`);
  plan.create(
    `${dir}/i18n/vi.ts`,
    `import type { en } from './en';\n\nexport const vi: typeof en = {\n  title: ${JSON.stringify(viPlaceholder(title))},\n};\n`,
  );
  for (const [lang, rel] of Object.entries(I18N_MERGE)) {
    plan.edit(rel, (text) => {
      if (text.includes(`@/features/${name}/i18n/${lang}'`)) return text;
      const imported = text.replace(
        /((?:^import \{ \w+ as \w+ \} from '@\/features\/[^']+';\n)+)/m,
        `$1import { ${lang} as ${ns} } from '@/features/${name}/i18n/${lang}';\n`,
      );
      if (imported === text) throw new GenError(`no feature imports found in ${rel}`);
      const head = lang === 'en' ? /export const en = \{/ : /export const vi: Resources = \{/;
      return insertInBlock(imported, head, `${ns},`, (block) => new RegExp(`^\\s+${ns},`, 'm').test(block));
    });
  }
}

// ----------------------------------------------------------------- screen

function parseRoute(raw) {
  const route = (raw ?? '').replace(/\.tsx$/, '').replace(/^\/+|\/+$/g, '');
  if (!route) throw new GenError('route is empty');
  const segments = route.split('/');
  const params = [];
  for (const seg of segments) {
    if (/^\(.+\)$/.test(seg)) continue;
    const m = seg.match(/^\[([A-Za-z_]\w*)\]$/);
    if (m) params.push(m[1]);
    else if (seg.startsWith('[') || seg.startsWith('_') || seg.startsWith('+'))
      throw new GenError(`unsupported segment "${seg}": plain [param] and (group) segments only`);
    else if (!KEBAB.test(seg)) throw new GenError(`segment "${seg}" must be kebab-case`);
  }
  // The URL drops groups and a trailing index (ENG-108: paths carry no group prefix).
  const urlSegments = segments.filter((s) => !/^\(.+\)$/.test(s) && s !== 'index');
  const statics = urlSegments.filter((s) => !s.startsWith('['));
  return { route, segments, params, urlSegments, statics };
}

/** `settings/badges` → `badges`; `badges/[badgeId]` → `badge-detail` (ENG-492 names a screen by what it shows). */
function screenNameOf({ urlSegments, statics }) {
  const last = urlSegments.at(-1);
  if (!last) throw new GenError('cannot name a screen for the root route: pass --name');
  if (last.startsWith('[')) return `${singular(statics.at(-1) ?? 'item')}-detail`;
  return last;
}

export function mobileScreen(plan, [rawRoute], flags) {
  if (!rawRoute)
    throw new GenError(
      'usage: pnpm gen mobile:screen <route> [--feature <f>] [--name <screen>] [--title "English title"]',
    );
  const parsed = parseRoute(rawRoute);
  const feature = flags.feature ?? parsed.statics[0];
  if (!feature || !plan.exists(`${featureDir(feature)}/index.ts`))
    throw new GenError(
      `feature "${feature ?? ''}" not found: pass --feature <f> or run pnpm gen mobile:feature ${feature ?? '<f>'}`,
    );
  const name = flags.name ?? screenNameOf(parsed);
  assertName('screen name', name, KEBAB, 'badge-detail');
  const Screen = `${pascal(name)}Screen`;
  const ns = camel(feature);
  const key = camel(name);
  const title = flags.title ?? sentence(name);
  const { params } = parsed;
  const dir = featureDir(feature);

  // Route file (ENG-490, ENG-491): params become props, nothing else.
  const routeRel = `${MOBILE}/app/${parsed.route}.tsx`;
  const route = params.length
    ? [
        "import { useLocalSearchParams } from 'expo-router';",
        `import { ${Screen} } from '@/features/${feature}';`,
        '',
        `export default function ${pascal(name)}Route() {`,
        `  const { ${params.join(', ')} } = useLocalSearchParams<{ ${params.map((p) => `${p}: string`).join('; ')} }>();`,
        `  return <${Screen} ${params.map((p) => `${p}={${p}}`).join(' ')} />;`,
        '}',
        '',
      ].join('\n')
    : `export { ${Screen} as default } from '@/features/${feature}';\n`;
  plan.createNew(routeRel, route);

  // Screen file (ENG-492).
  const props = params.length
    ? `{ ${params.join(', ')} }: { ${params.map((p) => `${p}: string`).join('; ')} }`
    : '';
  plan.createNew(
    `${dir}/screens/${name}-screen.tsx`,
    [
      "import { ScrollView } from 'react-native';",
      "import { useTranslation } from 'react-i18next';",
      "import { Text } from '@/shared/ui/text';",
      '',
      `/** ${title} (TODO: spec reference). */`,
      `export function ${Screen}(${props}) {`,
      '  const { t } = useTranslation();',
      '  return (',
      '    <ScrollView',
      '      contentInsetAdjustmentBehavior="automatic"',
      '      className="bg-background"',
      '      contentContainerClassName="gap-4 p-5 pb-12"',
      '    >',
      `      <Text>{t('${ns}.${key}.title')}</Text>`,
      ...params.map((p) => `      <Text className="text-muted-foreground">{${p}}</Text>`),
      '    </ScrollView>',
      '  );',
      '}',
      '',
    ].join('\n'),
  );

  // Barrel: the screen is exported for its route (ENG-492); drop the empty `export {}` stub.
  plan.edit(`${dir}/index.ts`, (text) =>
    appendLine(
      text.replace(/^export \{\};\n?/m, ''),
      `export { ${Screen} } from './screens/${name}-screen';`,
    ),
  );

  // Messages (ENG-493): `<feature>.<screen>.title` in both languages.
  addMessage(plan, `${dir}/i18n/en.ts`, 'en', key, `{ title: ${JSON.stringify(title)} }`);
  addMessage(plan, `${dir}/i18n/vi.ts`, 'vi', key, `{ title: ${JSON.stringify(viPlaceholder(title))} }`);

  // routes (ENG-108): a constant for a fixed path, a builder for a path with params.
  const path = `/${parsed.urlSegments.join('/')}`;
  const value = params.length
    ? `(${params.map((p) => `${p}: string`).join(', ')}): Href => ({ pathname: '${path}', params: { ${params.join(', ')} } })`
    : `'${path}'`;
  plan.edit(ROUTES_FILE, (text) => {
    if (new RegExp(`^  ${key}:`, 'm').test(text) || text.includes(`'${path}'`)) {
      plan.warn(`routes already has ${key} or ${path}; add the entry yourself`);
      return text;
    }
    return insertInBlock(text, /export const routes = \{/, `${key}: ${value},`);
  });

  plan.next(`navigate with routes.${key}${params.length ? `(${params.join(', ')})` : ''} (ENG-108)`);
  plan.next(
    `set the header title in the folder's _layout.tsx: <Stack.Screen name="…" options={{ title: t('${ns}.${key}.title') }} /> (ENG-495)`,
  );
  plan.next('pnpm --filter mobile typecheck   (regenerates the typed routes)');
}

// ---------------------------------------------------------------- graphql

/**
 * A document for an existing API operation, appended to `src/graphql/<api-module>/<kind>.graphql`
 * (ENG-496): the module is the one whose resolver declares the root field, `--module` overrides it.
 */
export function mobileGraphql(plan, [operation], flags) {
  const { name } = addGraphqlDocument(plan, { dir: GRAPHQL_DIR, operation, module: flags.module });
  plan.next(
    'pnpm --filter mobile codegen   (writes src/graphql/__generated__; import the document from @/graphql)',
  );
  plan.next(`pnpm gen mobile:hook <feature> <use-name> --operation ${name}   (a hook runs it, ENG-370)`);
}

// ------------------------------------------------------------------- hook

const GENERATED = `${GRAPHQL_DIR}/__generated__/graphql.ts`;

/** `use-match-detail` or `match-detail` → `match-detail` (the file is `use-<name>.ts`). */
function hookStem(raw, example) {
  const stem = (raw ?? '').replace(/\.ts$/, '').replace(/^use-/, '');
  assertName('hook name', stem, KEBAB, example);
  return stem;
}

/** A query that drives a screen (ENG-371, ENG-372): `useQuery` with a `requestPolicy`, `reload`. */
function mobileQueryHook(op, Hook) {
  const { param, value, types } = operationParams(op);
  const { key, path } = payloadValue(op);
  return [
    "import { useQuery } from 'urql';",
    "import { readApiError } from '@/core/graphql';",
    `import { ${[`${op.name}Document`, ...types.map((t) => `type ${t}`)].join(', ')} } from '@/graphql';`,
    '',
    `/** TODO: what ${Hook} reads (spec reference). */`,
    `export function ${Hook}(${param}) {`,
    '  const [{ data, fetching, error }, refetch] = useQuery({',
    `    query: ${op.name}Document,`,
    ...(value ? [`    variables: ${value},`] : []),
    "    requestPolicy: 'cache-and-network',",
    '  });',
    '  return {',
    `    ${key}: data?.${path} ?? null,`,
    '    loading: fetching && !data,',
    '    error: !data && error ? readApiError(error) : null,',
    "    reload: () => refetch({ requestPolicy: 'network-only' }),",
    '  };',
    '}',
    '',
  ].join('\n');
}

/**
 * A paged list (ENG-365, ENG-371, ENG-372): `client.query(...).toPromise()` with its own state,
 * `refresh` / `loadMore`, `refreshError` / `loadMoreError` and `status`; rows stay on a failed refetch.
 */
function mobilePagedHook(op, Hook) {
  const Query = `${op.name}Query`;
  const input = op.variables.length === 1 && op.variables[0] === 'input';
  const vars = (after) => (input ? `{ input: { first: PAGE_SIZE, after: ${after} } }` : '{}');
  return `import { useCallback, useEffect, useRef, useState } from 'react';
import { useClient } from 'urql';
import { readApiError, type ApiError } from '@/core/graphql';
import { ${op.name}Document, type ${Query} } from '@/graphql';

type Row = ${Query}['${op.field}']['data'][number];

/** TODO: page size (spec reference). */
const PAGE_SIZE = 20;

/** TODO: what ${Hook} lists (spec reference). */
export function ${Hook}() {
  const client = useClient();
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [refreshError, setRefreshError] = useState<ApiError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<ApiError | null>(null);
  const cursor = useRef<string | null>(null);
  const generation = useRef(0);
  const inFlight = useRef(false);
  /** Whether rows are on screen, so a failed refetch keeps them (ENG-100). */
  const hasData = useRef(false);

  /** \`silent\`: a background refetch without the pull-to-refresh spinner. */
  const refresh = useCallback(
    async (silent = false) => {
      const gen = ++generation.current;
      if (!silent) setRefreshing(true);
      setRefreshError(null);
      const { data, error: failure } = await client
        .query(${op.name}Document, ${vars('null')}, { requestPolicy: 'network-only' })
        .toPromise();
      if (gen !== generation.current) return;
      setRefreshing(false);
      if (!data) {
        const reason = readApiError(failure);
        if (hasData.current) return setRefreshError(reason);
        setError(reason);
        return setStatus('error');
      }
      const page = data.${op.field};
      cursor.current = page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null;
      hasData.current = true;
      setError(null);
      setRows(page.data);
      setStatus('ready');
    },
    [client],
  );

  const loadMore = useCallback(async () => {
    if (inFlight.current || !cursor.current) return;
    const gen = generation.current;
    inFlight.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const { data, error: failure } = await client
        .query(${op.name}Document, ${vars('cursor.current')}, { requestPolicy: 'network-only' })
        .toPromise();
      if (gen !== generation.current) return;
      if (!data) return setLoadMoreError(readApiError(failure));
      const page = data.${op.field};
      cursor.current = page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null;
      setRows((held) => [...held, ...page.data]);
    } finally {
      inFlight.current = false;
      setLoadingMore(false);
    }
  }, [client]);

  useEffect(() => {
    void refresh(true);
  }, [refresh]);

  return { rows, status, error, refreshing, refreshError, loadingMore, loadMoreError, refresh, loadMore };
}
`;
}

/** A mutation (ENG-361, ENG-371): `client.mutation(...).toPromise()` tracked by `usePending`, a `Result`. */
function mobileMutationHook(op, Hook) {
  const { param, value, types } = operationParams(op);
  const Mutation = `${op.name}Mutation`;
  const okOnly = op.payload.length === 1 && op.payload[0] === 'ok';
  const { path, key, whole } = payloadValue(op);
  const result = okOnly ? 'Result' : `Result<${Mutation}['${op.field}']${whole ? '' : `['${key}']`}>`;
  const typeImports = [...types, ...(okOnly ? [] : [Mutation])].map((t) => `type ${t}`);
  return [
    "import { useClient } from 'urql';",
    "import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';",
    `import { ${[`${op.name}Document`, ...typeImports].join(', ')} } from '@/graphql';`,
    '',
    `/** TODO: what ${op.field} does (spec reference). */`,
    `export function ${Hook}() {`,
    '  const client = useClient();',
    '  const { pending, track } = usePending();',
    `  const ${op.field} = (${param}): Promise<${result}> =>`,
    '    track(async () => {',
    `      const { data, error } = await client.mutation(${op.name}Document, ${value ?? '{}'}).toPromise();`,
    '      if (!data) return fail(readApiError(error));',
    '      // TODO: the follow-up (a store patch, a reload) goes here, inside track() (ENG-371).',
    `      return ${okOnly ? 'ok()' : `ok(data.${path})`};`,
    '    });',
    `  return { ${op.field}, pending };`,
    '}',
    '',
  ].join('\n');
}

/** A subscription (ENG-371): `useSubscriptionEvent` hands each event to the caller outside render. */
function mobileSubscriptionHook(op, Hook) {
  const { param, value, types } = operationParams(op);
  const Sub = `${op.name}Subscription`;
  const params = [...(param ? [param] : []), `onEvent: (event: ${Sub}['${op.field}']) => void`];
  return [
    "import { useSubscriptionEvent } from '@/core/graphql';",
    `import { ${[`${op.name}Document`, ...[...types, Sub].map((t) => `type ${t}`)].join(', ')} } from '@/graphql';`,
    '',
    `/** TODO: what ${Hook} listens to (spec reference). */`,
    `export function ${Hook}(${params.join(', ')}) {`,
    `  useSubscriptionEvent({ query: ${op.name}Document${value ? `, variables: ${value}` : ''} }, (data) =>`,
    `    onEvent(data.${op.field}),`,
    '  );',
    '}',
    '',
  ].join('\n');
}

function mobilePlainHook(Hook) {
  return [
    "import { useState } from 'react';",
    '',
    `/** TODO: what ${Hook} does (spec reference). */`,
    `export function ${Hook}() {`,
    '  const [value, setValue] = useState<string | null>(null);',
    '  return { value, setValue };',
    '}',
    '',
  ].join('\n');
}

/**
 * `mobile:hook <feature> <use-name> [--operation <Name>] [--export]`: `hooks/use-<name>.ts` of a
 * feature (ENG-376, ENG-392). With `--operation` it runs `<Name>Document` from `@/graphql` in the one
 * urql style (ENG-370..372); `--export` lists it in the barrel for other features (ENG-378, ENG-393).
 */
export function mobileHook(plan, [feature, rawName], flags) {
  assertName('feature', feature, KEBAB, 'matches');
  if (!plan.exists(`${featureDir(feature)}/index.ts`))
    throw new GenError(`feature "${feature}" not found: pnpm gen mobile:feature ${feature}`);
  const stem = hookStem(rawName, 'match-detail');
  const Hook = `use${pascal(stem)}`;
  const rel = `${featureDir(feature)}/hooks/use-${stem}.ts`;
  let source = mobilePlainHook(Hook);
  if (flags.operation) {
    const op = readClientOperation(plan, GRAPHQL_DIR, flags.operation, { generator: 'mobile:graphql' });
    source =
      op.kind === 'mutation'
        ? mobileMutationHook(op, Hook)
        : op.kind === 'subscription'
          ? mobileSubscriptionHook(op, Hook)
          : op.paged
            ? mobilePagedHook(op, Hook)
            : mobileQueryHook(op, Hook);
    if (!hasGeneratedDocument(plan, GENERATED, op.name))
      plan.next(`pnpm --filter mobile codegen   (${op.name}Document is not generated yet)`);
  }
  plan.createNew(rel, source);
  if (flags.export)
    plan.edit(`${featureDir(feature)}/index.ts`, (text) =>
      appendLine(text.replace(/^export \{\};\n?/m, ''), `export { ${Hook} } from './hooks/use-${stem}';`),
    );
  const via = flags.export ? ` or another feature through @/features/${feature}` : '';
  plan.next(
    `call ${Hook} from a screen or component of ${feature}${via} (ENG-370); knip fails on an unused hook or barrel entry (ENG-393)`,
  );
}
