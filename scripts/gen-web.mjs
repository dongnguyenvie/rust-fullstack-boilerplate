#!/usr/bin/env node
/**
 * Web generators (web-architecture phase 08, part A). Plain Node ESM, no dependencies.
 *
 *   pnpm gen:page <route> [--layout <name>] [--feature <x>] [--title "English title"]
 *       e.g. pnpm gen:page admin/users/[id] --layout admin --feature admin-users
 *     writes   app/pages/<route>.vue, app/views/<route>/view.vue
 *     patches  nuxt.config.ts (i18n.pages, app/admin/sign-in/onboarding routes),
 *              i18n/locales/en.json + vi.json (title key),
 *              app/core/navigation/routes.ts (ROUTES entry; prints the snippet when it cannot be inserted)
 *
 *   pnpm gen:feature <name>
 *     writes app/features/<name>/{index.ts, <name>-types.ts, components|composables|graphql/.gitkeep}
 *
 * Options: --web <dir> (default apps/web; used for fixtures), --dry-run.
 * Existing files are never overwritten.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_WEB = 'apps/web';
const SRC_DIR = 'app';
const PAGES_DIR = `${SRC_DIR}/pages`;
const VIEWS_DIR = `${SRC_DIR}/views`;
const FEATURES_DIR = `${SRC_DIR}/features`;
const ROUTES_FILE = `${SRC_DIR}/core/navigation/routes.ts`;
const NUXT_CONFIG = 'nuxt.config.ts';
const LOCALES_DIR = 'i18n/locales';
/** Routes whose first segment is session-only: they need `false` under `i18n.pages`. */
const UNPREFIXED_ROOTS = new Set(['app', 'admin', 'sign-in', 'onboarding']);
/** ROUTES group for a route's first segment; everything else is `public`. */
const ROUTE_GROUPS = { app: 'app', admin: 'admin', 'sign-in': 'auth', onboarding: 'onboarding' };

const fail = (message) => {
  console.error(`gen-web: ${message}`);
  process.exit(1);
};

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') flags.dryRun = true;
    else if (arg.startsWith('--')) {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) fail(`${arg} needs a value`);
      flags[arg.slice(2)] = value;
    } else positional.push(arg);
  }
  return { positional, flags };
}

const camel = (s) => s.replace(/-+([a-z0-9])/gi, (_, c) => c.toUpperCase());
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Collects creations and edits so a dry run touches nothing. */
class Plan {
  constructor(webDir, dryRun) {
    this.webDir = webDir;
    this.dryRun = dryRun;
    this.created = [];
    this.modified = [];
    this.warnings = [];
  }
  path(rel) {
    return join(this.webDir, rel);
  }
  shown(rel) {
    const fromCwd = relative(process.cwd(), this.path(rel));
    return fromCwd.startsWith('..') ? this.path(rel) : fromCwd;
  }
  create(rel, content) {
    const abs = this.path(rel);
    if (existsSync(abs)) {
      this.warnings.push(`skipped, already exists: ${this.shown(rel)}`);
      return false;
    }
    if (!this.dryRun) {
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, content);
    }
    this.created.push(this.shown(rel));
    return true;
  }
  modify(rel, content) {
    if (!this.dryRun) writeFileSync(this.path(rel), content);
    this.modified.push(this.shown(rel));
  }
  read(rel) {
    return readFileSync(this.path(rel), 'utf8');
  }
  report() {
    const tag = this.dryRun ? ' (dry run)' : '';
    for (const f of this.created) console.log(`created${tag}: ${f}`);
    for (const f of this.modified) console.log(`modified${tag}: ${f}`);
    for (const w of this.warnings) console.warn(`warning: ${w}`);
  }
}

function requireApp(webDir) {
  if (!existsSync(join(webDir, SRC_DIR)))
    fail(
      `${join(webDir, SRC_DIR)} does not exist. The generators target the new layout (srcDir ${DEFAULT_WEB}/${SRC_DIR}/); finish the app/ move first.`,
    );
}

// ---------------------------------------------------------------- feature

function genFeature(plan, name) {
  if (!name || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name))
    fail(`feature name must be kebab-case, got "${name ?? ''}"`);
  const dir = `${FEATURES_DIR}/${name}`;
  const typeName = `${capitalize(camel(name))}Placeholder`;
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
  for (const sub of ['components', 'composables', 'graphql']) plan.create(`${dir}/${sub}/.gitkeep`, '');
}

// ------------------------------------------------------------------- page

function parseRoute(raw) {
  const route = raw.replace(/\.vue$/, '').replace(/^\/+|\/+$/g, '');
  if (!route) fail('route is empty');
  const segments = route.split('/');
  const params = [];
  for (const seg of segments) {
    if (/[\[\]]/.test(seg)) {
      const m = seg.match(/^\[([A-Za-z_]\w*)\]$/);
      if (!m) fail(`unsupported segment "${seg}": only plain [param] segments are supported`);
      params.push(m[1]);
    } else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(seg)) fail(`segment "${seg}" must be kebab-case`);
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

function setNested(obj, key, value) {
  const parts = key.split('.');
  let node = obj;
  for (const p of parts.slice(0, -1)) {
    if (node[p] === undefined) node[p] = {};
    if (typeof node[p] !== 'object') return `"${p}" in ${key} is already a string`;
    node = node[p];
  }
  const last = parts.at(-1);
  if (node[last] !== undefined) return 'exists';
  node[last] = value;
  return null;
}

function addTitleKeys(plan, key, enTitle) {
  for (const [locale, value] of [
    ['en', enTitle],
    ['vi', `${enTitle} (cần dịch)`],
  ]) {
    const rel = `${LOCALES_DIR}/${locale}.json`;
    if (!existsSync(plan.path(rel))) {
      plan.warnings.push(`${rel} not found: add "${key}": "${value}" yourself`);
      continue;
    }
    const text = plan.read(rel);
    const json = JSON.parse(text);
    if (JSON.stringify(json, null, 2) + '\n' !== text) {
      plan.warnings.push(`${rel} is not canonical 2-space JSON, left alone: add "${key}": "${value}"`);
      continue;
    }
    const problem = setNested(json, key, value);
    if (problem === 'exists') plan.warnings.push(`${rel} already has "${key}", kept`);
    else if (problem) plan.warnings.push(`${rel}: ${problem}; add "${key}" yourself`);
    else plan.modify(rel, JSON.stringify(json, null, 2) + '\n');
  }
}

function addI18nPage(plan, route) {
  if (!existsSync(plan.path(NUXT_CONFIG)))
    return plan.warnings.push(`${NUXT_CONFIG} not found: add '${route}': false under i18n.pages`);
  const text = plan.read(NUXT_CONFIG);
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^\s*pages:\s*\{\s*$/.test(l));
  const hint = `add '${route}': false under i18n.pages yourself`;
  if (start < 0) return plan.warnings.push(`no "pages: {" block in ${NUXT_CONFIG}; ${hint}`);
  const indent = lines[start].match(/^\s*/)[0];
  const end = lines.findIndex(
    (l, i) => i > start && l.startsWith(indent) && /^\s*\},?\s*$/.test(l) && l.match(/^\s*/)[0] === indent,
  );
  if (end < 0) return plan.warnings.push(`could not find the end of i18n.pages; ${hint}`);
  const key = /^[A-Za-z_$][\w$]*$/.test(route) ? route : `'${route}'`;
  const block = lines.slice(start + 1, end);
  if (block.some((l) => l.trim().replace(/^['"]|['"]?:.*$/g, '') === route && l.includes(':'))) return;
  lines.splice(end, 0, `${indent}  ${key}: false,`);
  plan.modify(NUXT_CONFIG, lines.join('\n'));
}

function addRoutesEntry(plan, parsed) {
  const { segments, params } = parsed;
  const group = ROUTE_GROUPS[segments[0]] ?? 'public';
  const rest = segments.filter((s) => s !== 'index');
  const names = (group === 'public' ? rest : rest.slice(1)).filter((s) => !s.startsWith('['));
  let name = names.length
    ? names.map((s, i) => (i ? capitalize(camel(s)) : camel(s))).join('')
    : group === 'auth'
      ? 'signIn'
      : 'home';
  if (
    segments.length > 1 &&
    segments.at(-1) !== 'index' &&
    segments.at(-1).startsWith('[') &&
    params.length === 1
  )
    name += 'Detail';
  const path = urlOf(segments);
  // `page()` / `pageWith()` type the path against app/pages (ENG-385); `pageWith` takes one param.
  const value =
    params.length === 0
      ? `page('${path}')`
      : params.length === 1
        ? `pageWith('${path.replace(/\$\{(\w+)\}/g, ':$1()')}')`
        : `(${params.map((p) => `${p}: string`).join(', ')}) => \`${path}\``;
  const entry = `${name}: ${value},`;
  const snippet = `ROUTES.${group}: ${entry}`;
  if (!existsSync(plan.path(ROUTES_FILE)))
    return plan.warnings.push(`${ROUTES_FILE} not found; add ${snippet}`);
  const text = plan.read(ROUTES_FILE);
  const lines = text.split('\n');
  const start = lines.findIndex((l) => new RegExp(`^  ${group}: \\{\\s*$`).test(l));
  const end = start < 0 ? -1 : lines.findIndex((l, i) => i > start && /^ {2}\},?\s*$/.test(l));
  if (end < 0) return plan.warnings.push(`ROUTES.${group} not found in ${ROUTES_FILE}; add ${snippet}`);
  if (
    lines
      .slice(start, end)
      .some((l) => l.trim().startsWith(`${name}:`) || l.includes(`'${path}'`) || l.includes(`\`${path}\``))
  )
    return plan.warnings.push(`ROUTES.${group} already has ${name} or ${path}; not touched`);
  lines.splice(end, 0, `    ${entry}`);
  plan.modify(ROUTES_FILE, lines.join('\n'));
}

function genPage(plan, rawRoute, flags) {
  if (!rawRoute) fail('usage: gen:page <route> [--layout <name>] [--feature <x>] [--title "English title"]');
  const parsed = parseRoute(rawRoute);
  const { route, segments } = parsed;
  const feature = flags.feature;
  if (feature && !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(feature))
    fail(`--feature must be kebab-case, got "${feature}"`);
  const titleKey = titleKeyOf(parsed);
  const title =
    flags.title ??
    capitalize(
      segments
        .filter((s) => s !== 'index')
        .map((s) => (s.startsWith('[') ? 'detail' : s.replace(/-/g, ' ')))
        .join(' ') || 'Home',
    );
  const pageRel = `${PAGES_DIR}/${route}.vue`;
  if (existsSync(plan.path(pageRel))) fail(`${plan.shown(pageRel)} already exists; nothing written`);
  plan.create(pageRel, pageSource(parsed, flags.layout, title));
  plan.create(`${VIEWS_DIR}/${route}/view.vue`, viewSource(parsed, feature, titleKey));
  if (UNPREFIXED_ROOTS.has(segments[0])) addI18nPage(plan, route);
  addTitleKeys(plan, titleKey, title);
  addRoutesEntry(plan, parsed);
}

// ------------------------------------------------------------------- main

const [command, ...rest] = process.argv.slice(2);
const { positional, flags } = parseArgs(rest);
if (!['page', 'feature'].includes(command)) fail('usage: gen-web.mjs page|feature <arg> [options]');
const webDir = resolve(flags.web ? resolve(process.cwd(), flags.web) : join(REPO_ROOT, DEFAULT_WEB));
requireApp(webDir);
const plan = new Plan(webDir, Boolean(flags.dryRun));
if (command === 'page') genPage(plan, positional[0], flags);
else genFeature(plan, positional[0]);
plan.report();
