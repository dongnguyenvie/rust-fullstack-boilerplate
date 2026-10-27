/**
 * Web targets (docs/web-architecture.md, ENG-380..386, ENG-460, ENG-131). Paths are under
 * `apps/web`: pages → views → features → shared → core, every file imports what it uses.
 */
import { apiModuleOf, buildDocument } from '../lib/graphql-doc.mjs';
import { addJsonKeys, insertInBlock, viPlaceholder } from '../lib/edit.mjs';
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

/** File per definition kind inside `app/graphql/<api-module>/` (ENG-131). */
const KIND_FILE = { query: 'queries', mutation: 'mutations', subscription: 'subscriptions' };

/**
 * A document for an existing API operation, appended to `app/graphql/<api-module>/<kind>.graphql`
 * (ENG-131): the module is the one whose resolver declares the root field, `--module` overrides it.
 */
export function webGraphql(plan, [operation], flags) {
  const { document, field, kind, name } = buildDocument(plan.root, operation, plan);
  const apiModule = flags.module ?? apiModuleOf(plan.root, field);
  if (!apiModule)
    throw new GenError(
      `no resolver under apps/api/src/modules declares ${field}: pass --module <api-module>`,
    );
  assertName('module', apiModule, KEBAB, 'support');
  const rel = `${APP}/graphql/${apiModule}/${KIND_FILE[kind]}.graphql`;
  if (plan.exists(rel)) {
    if (new RegExp(`\\b${kind}\\s+${name}\\b`).test(plan.read(rel)))
      throw new GenError(`${rel} already has ${name}`);
    plan.edit(rel, (text) => `${text.replace(/\s*$/, '')}\n\n${document}`);
  } else plan.create(rel, document);
  plan.next(`trim the selection in ${rel} to the fields the screen uses`);
  plan.next(
    `pnpm --filter web codegen, then run ${name}Document from a feature composable (pnpm check:graphql fails on an unused document)`,
  );
}
