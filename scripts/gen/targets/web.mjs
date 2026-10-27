/**
 * Web targets (docs/web-architecture.md, ENG-380..386, ENG-460, ENG-131). Paths are under
 * `apps/web`: pages → views → features → shared → core, every file imports what it uses.
 */
import { addGraphqlDocument } from '../lib/graphql-doc.mjs';
import {
  hasGeneratedDocument,
  operationParams,
  payloadValue,
  readClientOperation,
  typeSuffix,
} from '../lib/client-op.mjs';
import { addJsonKeys, appendLine, insertInBlock, viPlaceholder } from '../lib/edit.mjs';
import { GenError, KEBAB, assertName, camel, capitalize, pascal } from '../lib/names.mjs';

const WEB = 'apps/web';
const APP = `${WEB}/app`;
const ROUTES_FILE = `${APP}/core/navigation/routes.ts`;
const NUXT_CONFIG = `${WEB}/nuxt.config.ts`;
const LOCALES = `${WEB}/i18n/locales`;
/** Routes whose first segment is session-only: they need `false` under `i18n.pages`. */
const UNPREFIXED_ROOTS = new Set(['app', 'admin', 'sign-in', 'onboarding']);
/** ROUTES group for a route's first segment; everything else is `public`. */
const ROUTE_GROUPS = { app: 'app', admin: 'admin', 'sign-in': 'auth', onboarding: 'onboarding' };

// ---------------------------------------------------------------- feature

export function webFeature(plan, [name]) {
  assertName('feature name', name, KEBAB, 'promo-banner');
  const dir = `${APP}/features/${name}`;
  const typeName = `${pascal(name)}Placeholder`;
  plan.create(
    `${dir}/index.ts`,
    `/**
 * Public API of the "${name}" feature (R4): the only entry point for code outside
 * this folder. Import from '~/features/${name}', never from a file inside it.
 *
 * Do not re-export side-effect, heavy or server-only files (plugins, ag-grid
 * registration, anything that touches \`process.server\`): import those by path
 * where they are needed, so the barrel stays cheap and cycle-free.
 */
export type { ${typeName} } from './${name}-types';
`,
  );
  plan.create(
    `${dir}/${name}-types.ts`,
    `/** Placeholder: replace with the real ${name} types. */\nexport type ${typeName} = Record<string, never>;\n`,
  );
  for (const sub of ['components', 'composables']) plan.create(`${dir}/${sub}/.gitkeep`, '');
}

// ------------------------------------------------------------------- page

function parseRoute(raw) {
  const route = (raw ?? '').replace(/\.vue$/, '').replace(/^\/+|\/+$/g, '');
  if (!route) throw new GenError('route is empty');
  const segments = route.split('/');
  const params = [];
  for (const seg of segments) {
    if (/[[\]]/.test(seg)) {
      const m = seg.match(/^\[([A-Za-z_]\w*)\]$/);
      if (!m) throw new GenError(`unsupported segment "${seg}": only plain [param] segments are supported`);
      params.push(m[1]);
    } else if (!KEBAB.test(seg)) throw new GenError(`segment "${seg}" must be kebab-case`);
  }
  return { route, segments, params };
}

const urlOf = (segments) => {
  const parts = segments.map((s) => (s.startsWith('[') ? '${' + s.slice(1, -1) + '}' : s));
  if (parts.at(-1) === 'index') parts.pop();
  return '/' + parts.join('/');
};

function pageSource({ route, params }, layout, title) {
  const imports = [];
  if (layout) imports.push('definePageMeta');
  if (params.length) imports.push('useRoute');
  const lines = ['<script setup lang="ts">'];
  if (imports.length) lines.push(`import { ${imports.join(', ')} } from '#imports';`);
  lines.push(`import View from '~/views/${route}/view.vue';`, '', `/** ${title} (TODO: spec reference). */`);
  if (layout) lines.push(`definePageMeta({ layout: '${layout}' });`);
  if (params.length) lines.push('const route = useRoute();');
  lines.push('</script>', '', '<template>');
  const props = params.map((p) => ` :${p}="String(route.params.${p})"`).join('');
  lines.push(`  <View${props} />`, '</template>', '');
  return lines.join('\n');
}

function viewSource({ params }, feature, titleKey) {
  const lines = ['<script setup lang="ts">', "import { useHead, useI18n } from '#imports';"];
  if (feature) lines.push(`// import { … } from '~/features/${feature}';`);
  lines.push('');
  if (params.length) lines.push(`defineProps<{ ${params.map((p) => `${p}: string`).join('; ')} }>();`);
  lines.push(
    'const { t } = useI18n();',
    '',
    `useHead({ title: () => t('${titleKey}') });`,
    '</script>',
    '',
    '<template>',
    '  <section />',
    '</template>',
    '',
  );
  return lines.join('\n');
}

/** i18n title key: `<segments camelCased>.title`, a trailing [param] reads as `detail`. */
function titleKeyOf({ segments }) {
  const parts = segments.filter((s) => s !== 'index').map((s) => (s.startsWith('[') ? 'detail' : camel(s)));
  if (!parts.length) parts.push('home');
  return [...parts, 'title'].join('.');
}

function addI18nPage(plan, route) {
  const hint = `add '${route}': false under i18n.pages in ${NUXT_CONFIG} yourself`;
  if (!plan.exists(NUXT_CONFIG)) return plan.warn(hint);
  plan.edit(NUXT_CONFIG, (text) => {
    const lines = text.split('\n');
    const start = lines.findIndex((l) => /^\s*pages:\s*\{\s*$/.test(l));
    if (start < 0) return (plan.warn(`no "pages: {" block; ${hint}`), text);
    const indent = lines[start].match(/^\s*/)[0];
    const end = lines.findIndex(
      (l, i) => i > start && /^\s*\},?\s*$/.test(l) && l.match(/^\s*/)[0] === indent,
    );
    if (end < 0) return (plan.warn(`could not find the end of i18n.pages; ${hint}`), text);
    const key = /^[A-Za-z_$][\w$]*$/.test(route) ? route : `'${route}'`;
    const block = lines.slice(start + 1, end);
    if (block.some((l) => l.includes(':') && l.trim().replace(/^['"]|['"]?:.*$/g, '') === route)) return text;
    lines.splice(end, 0, `${indent}  ${key}: false,`);
    return lines.join('\n');
  });
}

/** The ROUTES key and value of a parsed route (ENG-385). */
function routesEntry({ segments, params }) {
  const group = ROUTE_GROUPS[segments[0]] ?? 'public';
  const rest = segments.filter((s) => s !== 'index');
  const names = (group === 'public' ? rest : rest.slice(1)).filter((s) => !s.startsWith('['));
  let name = names.length
    ? names.map((s, i) => (i ? capitalize(camel(s)) : camel(s))).join('')
    : group === 'auth'
      ? 'signIn'
      : 'home';
  if (segments.length > 1 && segments.at(-1).startsWith('[') && params.length === 1) name += 'Detail';
  const path = urlOf(segments);
  // `page()` / `pageWith()` type the path against app/pages (ENG-385); `pageWith` takes one param.
  const value =
    params.length === 0
      ? `page('${path}')`
      : params.length === 1
        ? `pageWith('${path.replace(/\$\{(\w+)\}/g, ':$1()')}')`
        : `(${params.map((p) => `${p}: string`).join(', ')}) => \`${path}\``;
  return { group, name, path, value };
}

function addRoutesEntry(plan, { group, name, path, value }) {
  const snippet = `ROUTES.${group}: ${name}: ${value},`;
  if (!plan.exists(ROUTES_FILE)) return plan.warn(`${ROUTES_FILE} not found; add ${snippet}`);
  plan.edit(ROUTES_FILE, (text) => {
    const lines = text.split('\n');
    const start = lines.findIndex((l) => new RegExp(`^  ${group}: \\{\\s*$`).test(l));
    const end = start < 0 ? -1 : lines.findIndex((l, i) => i > start && /^ {2}\},?\s*$/.test(l));
    if (end < 0) return (plan.warn(`ROUTES.${group} not found in ${ROUTES_FILE}; add ${snippet}`), text);
    const block = lines.slice(start, end);
    if (
      block.some(
        (l) => l.trim().startsWith(`${name}:`) || l.includes(`'${path}'`) || l.includes(`\`${path}\``),
      )
    )
      return (plan.warn(`ROUTES.${group} already has ${name} or ${path}; not touched`), text);
    lines.splice(end, 0, `    ${name}: ${value},`);
    return lines.join('\n');
  });
}

export function webPage(plan, [rawRoute], flags) {
  if (!rawRoute)
    throw new GenError(
      'usage: pnpm gen web:page <route> [--layout <name>] [--feature <x>] [--title "English title"]',
    );
  const parsed = parseRoute(rawRoute);
  const { route, segments } = parsed;
  if (flags.feature) assertName('--feature', flags.feature, KEBAB, 'admin-users');
  const titleKey = titleKeyOf(parsed);
  const title =
    flags.title ??
    capitalize(
      segments
        .filter((s) => s !== 'index')
        .map((s) => (s.startsWith('[') ? 'detail' : s.replace(/-/g, ' ')))
        .join(' ') || 'Home',
    );
  plan.createNew(`${APP}/pages/${route}.vue`, pageSource(parsed, flags.layout, title));
  plan.create(`${APP}/views/${route}/view.vue`, viewSource(parsed, flags.feature, titleKey));
  if (UNPREFIXED_ROOTS.has(segments[0])) addI18nPage(plan, route);
  addJsonKeys(plan, `${LOCALES}/en.json`, { [titleKey]: title });
  addJsonKeys(plan, `${LOCALES}/vi.json`, { [titleKey]: viPlaceholder(title) });
  const entry = routesEntry(parsed);
  addRoutesEntry(plan, entry);
  return { titleKey, title, entry };
}

// ------------------------------------------------------------- admin page

/**
 * A console area (ENG-384): `features/admin-<name>`, the page `/admin/<name>` on the admin layout,
 * its title `admin.<name>.title`, the nav label `nav.admin.<key>` and an ADMIN_NAV entry.
 */
export function webAdminPage(plan, [name], flags) {
  assertName('admin area', name, KEBAB, 'promo-codes');
  const permission = flags.permission ?? 'ADMIN_WRITE';
  if (!/^[A-Z][A-Z0-9_]*$/.test(permission))
    throw new GenError('--permission is a PermissionKey member (SUPPORT_READ)');
  const icon = flags.icon ?? 'FileText';
  const feature = `admin-${name}`;
  webFeature(plan, [feature]);
  const { title, entry } = webPage(plan, [`admin/${name}`], { layout: 'admin', feature, title: flags.title });
  const navKey = `nav.admin.${entry.name}`;
  addJsonKeys(plan, `${LOCALES}/en.json`, { [navKey]: title });
  addJsonKeys(plan, `${LOCALES}/vi.json`, { [navKey]: viPlaceholder(title) });
  if (plan.exists(ROUTES_FILE)) {
    const item = `{ labelKey: '${navKey}', to: ROUTES.admin.${entry.name}, icon: '${icon}', permission: PermissionKey.${permission} },`;
    plan.edit(ROUTES_FILE, (text) =>
      /export const ADMIN_NAV = \[/.test(text)
        ? insertInBlock(text, /export const ADMIN_NAV = \[/, item, (block) => block.includes(`'${navKey}'`))
        : (plan.warn(`ADMIN_NAV not found; add ${item}`), text),
    );
  }
  if (!flags.permission)
    plan.warn('ADMIN_NAV entry uses PermissionKey.ADMIN_WRITE: pass --permission <KEY> for the real one');
  if (!flags.icon)
    plan.next(
      `pick the nav icon: '${icon}' is a placeholder (a new icon also goes in ADMIN_NAV_ICONS, nav-icons.ts)`,
    );
}

// ---------------------------------------------------------------- graphql

/**
 * A document for an existing API operation, appended to `app/graphql/<api-module>/<kind>.graphql`
 * (ENG-131): the module is the one whose resolver declares the root field, `--module` overrides it.
 */
export function webGraphql(plan, [operation], flags) {
  const { name } = addGraphqlDocument(plan, { dir: `${APP}/graphql`, operation, module: flags.module });
  plan.next(
    `pnpm --filter web codegen, then run ${name}Document from a feature composable (pnpm check:graphql fails on an unused document)`,
  );
  plan.next(`pnpm gen web:composable <feature> <use-name> --operation ${name}   (ENG-386, ENG-433)`);
}

// ------------------------------------------------------------- composable

const GENERATED = `${APP}/graphql/__generated__/graphql.ts`;
const ERRORS_IMPORT = '~/core/graphql/graphql-errors';

/** `import { A, type B } from '~/graphql';` for a document and its codegen types. */
const graphqlImport = (op, types) =>
  `import { ${[`${op.name}Document`, ...types.map((t) => `type ${t}`)].join(', ')} } from '~/graphql';`;

/** `T` of the value an action or `get()` hands back: the single payload field, else the payload. */
function valueType(op) {
  const { key, whole } = payloadValue(op);
  const T = `${op.name}${typeSuffix(op.kind)}`;
  return { T, type: `${T}['${op.field}']${whole ? '' : `['${key}']`}` };
}

/** A member read that fills screen state on mount (ENG-386, ENG-433): villus `useQuery`, `refresh()`. */
function webQueryComposable(op, use) {
  const { param, value, types } = operationParams(op, { getter: true });
  const { key, path } = payloadValue(op);
  return `import { useQuery } from 'villus';
${graphqlImport(op, types)}
import { operationFailure } from '${ERRORS_IMPORT}';
import { computed } from 'vue';

/** TODO: what ${use} reads (spec reference). */
export function ${use}(${param}) {
  const query = useQuery({ query: ${op.name}Document${value ? `, variables: ${value}` : ''} });
  return {
    ${key}: computed(() => query.data.value?.${path} ?? null),
    loading: query.isFetching,
    failure: computed(() => (query.error.value ? operationFailure(query.error.value) : null)),
    refresh: () => query.execute(),
  };
}
`;
}

/** A one-shot member read run on demand (ENG-433): `fetchOnMount: false`, `get()` hands the value back. */
function webGetComposable(op, use) {
  const { param, value, types } = operationParams(op);
  const { path } = payloadValue(op);
  const { T, type } = valueType(op);
  return `import { useQuery } from 'villus';
${graphqlImport(op, [...types, T])}
import { operationFailure, type ActionResult } from '${ERRORS_IMPORT}';

/** TODO: what ${use} reads (spec reference). Call \`get()\` from a handler; it needs a component setup. */
export function ${use}() {
  const query = useQuery({ query: ${op.name}Document, fetchOnMount: false });

  async function get(${param}): Promise<ActionResult<${type}>> {
    const { data, error } = await query.execute(${value ? `{ variables: ${value} }` : ''});
    if (error || !data) return { data: null, failure: operationFailure(error) };
    return { data: data.${path}, failure: null };
  }

  return { get };
}
`;
}

/** A member page list (ENG-100, ENG-433): `fetchOnMount: false`, `refresh()` on mount, `loadMore()`. */
function webPagedComposable(op, use) {
  const Q = `${op.name}Query`;
  const input = op.variables.length === 1 && op.variables[0] === 'input';
  const vars = (after) => (input ? `{ input: { first: PAGE_SIZE, after: ${after} } }` : '{}');
  return `import { useQuery } from 'villus';
${graphqlImport(op, [Q])}
import { operationFailure, type ApiFailure } from '${ERRORS_IMPORT}';
import { computed, onMounted, ref } from 'vue';

type Row = ${Q}['${op.field}']['data'][number];

/** TODO: page size (spec reference). */
const PAGE_SIZE = 20;

/** TODO: what ${use} lists (spec reference). */
export function ${use}() {
  const rows = ref<Row[]>([]);
  const cursor = ref<string | null>(null);
  const status = ref<'loading' | 'ready' | 'error'>('loading');
  const loadingMore = ref(false);
  /** ENG-100: a failed page or refetch keeps the rows on screen and says so. */
  const refreshError = ref<ApiFailure | null>(null);
  const loadMoreError = ref<ApiFailure | null>(null);
  const query = useQuery({
    query: ${op.name}Document,
    variables: ${input ? '{ input: { first: PAGE_SIZE, after: null as string | null } }' : '{}'},
    fetchOnMount: false,
  });

  async function refresh() {
    if (!rows.value.length) status.value = 'loading';
    const { data, error } = await query.execute({ variables: ${vars('null')} });
    if (error || !data) {
      if (!rows.value.length) status.value = 'error';
      else refreshError.value = operationFailure(error);
      return;
    }
    refreshError.value = null;
    const page = data.${op.field};
    rows.value = page.data;
    cursor.value = page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null;
    status.value = 'ready';
  }

  async function loadMore() {
    if (!cursor.value || loadingMore.value) return;
    loadingMore.value = true;
    loadMoreError.value = null;
    const { data, error } = await query.execute({ variables: ${vars('cursor.value')} });
    loadingMore.value = false;
    if (!data) {
      loadMoreError.value = operationFailure(error);
      return;
    }
    const page = data.${op.field};
    rows.value = [...rows.value, ...page.data];
    cursor.value = page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null;
  }

  onMounted(refresh);

  return {
    rows,
    status,
    hasMore: computed(() => !!cursor.value),
    loadingMore,
    refreshError,
    loadMoreError,
    refresh,
    loadMore,
  };
}
`;
}

/** A member mutation (ENG-386): villus `useMutation`, the action returns its failure or value. */
function webMutationComposable(op, use) {
  const { param, value, types } = operationParams(op);
  const okOnly = op.payload.length === 1 && op.payload[0] === 'ok';
  const { path } = payloadValue(op);
  const { T, type } = valueType(op);
  const result = okOnly ? 'ApiFailure | null' : `ActionResult<${type}>`;
  const failure = okOnly ? 'operationFailure(error)' : '{ data: null, failure: operationFailure(error) }';
  return `import { useMutation } from 'villus';
${graphqlImport(op, okOnly ? types : [...types, T])}
import { operationFailure, type ${okOnly ? 'ApiFailure' : 'ActionResult'} } from '${ERRORS_IMPORT}';

/** TODO: what ${op.field} does (spec reference). */
export function ${use}() {
  const mutation = useMutation(${op.name}Document);

  async function ${op.field}(${param}): Promise<${result}> {
    const { data, error } = await mutation.execute(${value ?? '{}'});
    if (error || !data) return ${failure};
    return ${okOnly ? 'null' : `{ data: data.${path}, failure: null }`};
  }

  return { ${op.field}, pending: mutation.isFetching };
}
`;
}

/** A member subscription (ENG-386): villus `useSubscription`, each event handed to the caller. */
function webSubscriptionComposable(op, use) {
  const { param, value, types } = operationParams(op, { getter: true });
  const S = `${op.name}Subscription`;
  const params = [...(param ? [param] : []), `onEvent: (event: ${S}['${op.field}']) => void`];
  return `import { useSubscription } from 'villus';
${graphqlImport(op, [...types, S])}

/** TODO: what ${use} listens to (spec reference). A listener component mounts it (ENG-386). */
export function ${use}(${params.join(', ')}) {
  useSubscription<${S}, ${S} | null>({ query: ${op.name}Document${value ? `, variables: ${value}` : ''} }, ({ data }) => {
    if (data) onEvent(data.${op.field});
    return data ?? null;
  });
}
`;
}

/** A console read or write (ENG-384, ENG-431): \`adminRequest\`, the result as an \`ActionResult\`. */
function webAdminComposable(op, use) {
  const { param, value, types } = operationParams(op);
  if (op.paged) {
    const Q = `${op.name}Query`;
    const input = op.variables.length === 1 && op.variables[0] === 'input';
    return `${graphqlImport(op, [Q])}
import { adminRequest, useCursorPages } from '~/features/admin';
import type { ApiFailure } from '${ERRORS_IMPORT}';
import { ref } from 'vue';

type Row = ${Q}['${op.field}']['data'][number];

/** TODO: page size (spec reference). */
const PAGE_SIZE = 25;

/** TODO: what ${use} lists (spec reference). Page numbers over the cursor (useCursorPages). */
export function ${use}() {
  const rows = ref<Row[]>([]);
  const loading = ref(true);
  const failure = ref<ApiFailure | null>(null);
  const pages = useCursorPages();

  async function refresh() {
    const result = await adminRequest(${op.name}Document, ${input ? '{ input: { first: PAGE_SIZE, after: pages.after.value } }' : '{}'});
    loading.value = false;
    failure.value = result.failure;
    if (result.failure) {
      rows.value = [];
      return;
    }
    rows.value = result.data.${op.field}.data;
    pages.received(result.data.${op.field}.pageInfo);
  }

  function goTo(page: number) {
    pages.page.value = page;
    return refresh();
  }

  return { rows, loading, failure, pages, refresh, goTo };
}
`;
  }
  const { path } = payloadValue(op);
  const { T, type } = valueType(op);
  const action = op.kind === 'query' ? 'get' : op.field;
  return `${graphqlImport(op, [...types, T])}
import { adminRequest } from '~/features/admin';
import type { ActionResult } from '${ERRORS_IMPORT}';
import { ref } from 'vue';

/** TODO: what ${use} ${op.kind === 'query' ? 'reads' : 'does'} (spec reference). */
export function ${use}() {
  const pending = ref(false);

  async function ${action}(${param}): Promise<ActionResult<${type}>> {
    pending.value = true;
    const result = await adminRequest(${op.name}Document${value ? `, ${value}` : ''});
    pending.value = false;
    return result.failure ? result : { data: result.data.${path}, failure: null };
  }

  return { ${action}, pending };
}
`;
}

function webPlainComposable(use) {
  return `import { ref } from 'vue';

/** TODO: what ${use} does (spec reference). */
export function ${use}() {
  const value = ref<string | null>(null);
  return { value };
}
`;
}

/**
 * \`web:composable <feature> <use-name> [--operation <Name>] [--get] [--export]\`: one
 * \`composables/use-<name>.ts\` (ENG-381, ENG-383). With \`--operation\` it runs \`<Name>Document\` from
 * \`~/graphql\`: villus for member features (no \`cachePolicy\`, ENG-433), \`adminRequest\` in a
 * console area (ENG-384). \`--get\` makes a query a one-shot \`get()\`; \`--export\` adds it to the barrel.
 */
export function webComposable(plan, [feature, rawName], flags) {
  assertName('feature', feature, KEBAB, 'matches');
  const dir = `${APP}/features/${feature}`;
  if (!plan.exists(`${dir}/index.ts`))
    throw new GenError(`feature "${feature}" not found: pnpm gen web:feature ${feature}`);
  const stem = (rawName ?? '').replace(/\.ts$/, '').replace(/^use-/, '');
  assertName('composable name', stem, KEBAB, 'match-detail');
  const use = `use${pascal(stem)}`;
  let source = webPlainComposable(use);
  if (flags.operation) {
    const op = readClientOperation(plan, `${APP}/graphql`, flags.operation, { generator: 'web:graphql' });
    const staff = feature.startsWith('admin-');
    if (/^admin[A-Z]/.test(op.field) !== staff)
      throw new GenError(
        staff
          ? `${op.name} is a member operation: a console area (features/admin-*) runs admin operations`
          : `${op.name} is a staff operation: generate it in a console area, features/admin-<area> (ENG-384)`,
      );
    if (flags.get && op.kind !== 'query') throw new GenError('--get is for a query');
    source = staff
      ? webAdminComposable(op, use)
      : op.kind === 'mutation'
        ? webMutationComposable(op, use)
        : op.kind === 'subscription'
          ? webSubscriptionComposable(op, use)
          : op.paged
            ? webPagedComposable(op, use)
            : flags.get
              ? webGetComposable(op, use)
              : webQueryComposable(op, use);
    if (!hasGeneratedDocument(plan, GENERATED, op.name))
      plan.next(`pnpm --filter web codegen   (${op.name}Document is not generated yet)`);
  }
  plan.createNew(`${dir}/composables/use-${stem}.ts`, source);
  plan.remove(`${dir}/composables/.gitkeep`);
  if (flags.export)
    plan.edit(`${dir}/index.ts`, (text) =>
      appendLine(text, `export { ${use} } from './composables/use-${stem}';`),
    );
  plan.next(
    `call ${use} from a view or component${flags.export ? ` (other features: ~/features/${feature})` : ' of the feature'}; pages and components never import a *Document (ENG-386)`,
  );
}
