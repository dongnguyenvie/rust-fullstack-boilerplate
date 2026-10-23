#!/usr/bin/env node
// Codemod: replace Nuxt auto-imports with explicit imports in a Nuxt web app.
//
//   node scripts/codemod/explicit-imports.mjs --web apps/web --src <dir> [--write] [--map-out <file.json>] [--files <a,b,…>]
//
// --src is relative to --web: "." for a Nuxt 3 layout, "app" for a Nuxt 4 srcDir.
// The name → source map is derived from the declarations `nuxt prepare` writes in <web>/.nuxt, so run
// `npx nuxt prepare` with auto-imports still ON before running this. Scope analysis uses TypeScript for
// script blocks and Vue's template compiler for templates. Dry-run by default; --write rewrites files and
// formats them with the repo's Prettier.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  GLOBAL_COMPONENTS,
  analyzeTemplate,
  lineOf,
  listSourceFiles,
  loadTools,
  makeProgram,
  parseArgs,
  pascal,
  tagIsBound,
  topLevelNames,
} from './lib.mjs';

const args = parseArgs(process.argv.slice(2));
if (!args.web || !args.src) {
  console.error(
    'usage: explicit-imports.mjs --web <webDir> --src <srcDir relative to web> [--write] [--map-out f.json] [--files a,b]',
  );
  process.exit(2);
}
const webDir = path.resolve(args.web);
const srcDir = path.resolve(webDir, args.src);
const nuxtDir = path.join(webDir, '.nuxt');
const WRITE = Boolean(args.write);
const { req, ts, sfc, dom } = loadTools(webDir);

// Compiler macros and template globals are never imported.
const MACROS = new Set([
  'defineProps',
  'defineEmits',
  'defineModel',
  'defineExpose',
  'withDefaults',
  'defineOptions',
  'defineSlots',
]);

// ---------------------------------------------------------------------------------------------
// Name → source map
// ---------------------------------------------------------------------------------------------

let piniaExports = new Set([
  'defineStore',
  'storeToRefs',
  'acceptHMRUpdate',
  'mapStores',
  'mapState',
  'mapActions',
]);
try {
  piniaExports = new Set(Object.keys(req('pinia')));
} catch {}

const posix = (p) => p.split(path.sep).join('/');
const stripExt = (p) => p.replace(/\.(d\.ts|ts|mts|js|mjs|tsx|jsx)$/, '');

/** Module specifier the app should import a project file by. */
function projectSpecifier(abs, keepExt) {
  let p = keepExt ? abs : stripExt(abs);
  if (!keepExt) p = p.replace(/\/index$/, '');
  const relSrc = path.relative(srcDir, p);
  if (!relSrc.startsWith('..') && !path.isAbsolute(relSrc)) return '~/' + posix(relSrc);
  const relWeb = path.relative(webDir, p);
  if (!relWeb.startsWith('..') && !path.isAbsolute(relWeb)) return '~~/' + posix(relWeb);
  return null;
}

function functionSource(spec, baseDir, imported) {
  if (spec === 'vue') return 'vue';
  if (spec === 'pinia') return 'pinia';
  if (spec.startsWith('.') || path.isAbsolute(spec)) {
    const abs = path.resolve(baseDir, spec);
    if (abs.includes(`${path.sep}node_modules${path.sep}`)) {
      if (/[\\/]node_modules[\\/](pinia|@pinia[\\/]nuxt)[\\/]/.test(abs) && piniaExports.has(imported))
        return 'pinia';
      if (/[\\/]node_modules[\\/]vue[\\/]/.test(abs)) return 'vue';
      return '#imports';
    }
    return projectSpecifier(abs, false) ?? '#imports';
  }
  if (piniaExports.has(imported) && /pinia/.test(spec)) return 'pinia';
  return '#imports';
}

function buildFunctionMap() {
  const fns = new Map();
  const typesFile = path.join(nuxtDir, 'types', 'imports.d.ts');
  const rootFile = path.join(nuxtDir, 'imports.d.ts');
  if (fs.existsSync(typesFile)) {
    const text = fs.readFileSync(typesFile, 'utf8');
    const baseDir = path.dirname(typesFile);
    // First `declare global` block only; the `declare module 'vue'` block repeats the same names.
    const globalBlock = text.split(/\n\/\/ for type re-export|\ndeclare module 'vue'/)[0];
    for (const m of globalBlock.matchAll(
      /^\s*const ([\w$]+): typeof import\('([^']+)'\)(?:\.([\w$]+)|\['([^']+)'\])/gm,
    )) {
      const [, name, spec, dot, br] = m;
      const imported = dot ?? br;
      fns.set(name, { source: functionSource(spec, baseDir, imported), imported, kind: 'value' });
    }
    for (const m of text.matchAll(/export type \{([^}]+)\} from '([^']+)'/g)) {
      for (const part of m[1].split(',')) {
        const [imp, local] = part.trim().split(/\s+as\s+/);
        if (!imp) continue;
        const name = (local ?? imp).trim();
        if (!fns.has(name))
          fns.set(name, {
            source: functionSource(m[2], baseDir, imp.trim()),
            imported: imp.trim(),
            kind: 'type',
          });
      }
    }
  } else if (fs.existsSync(rootFile)) {
    const text = fs.readFileSync(rootFile, 'utf8');
    const baseDir = path.dirname(rootFile);
    for (const m of text.matchAll(/export (type )?\{([^}]+)\} from '([^']+)'/g)) {
      const isType = Boolean(m[1]);
      let spec = m[3];
      for (const part of m[2].split(',')) {
        const [imp, local] = part.trim().split(/\s+as\s+/);
        if (!imp) continue;
        const name = (local ?? imp).trim();
        const source = spec.startsWith('#') ? '#imports' : functionSource(spec, baseDir, imp.trim());
        if (!fns.has(name) || !isType)
          fns.set(name, { source, imported: imp.trim(), kind: isType ? 'type' : 'value' });
      }
    }
  } else {
    throw new Error(`no imports declaration in ${nuxtDir}; run \`npx nuxt prepare\` with auto-imports on`);
  }
  // Anything coming from '#imports' is imported under its global name (that is what #imports exports).
  for (const [name, e] of fns) if (e.source === '#imports') e.imported = name;
  return fns;
}

function buildComponentMap() {
  const comps = new Map();
  const candidates = [path.join(nuxtDir, 'components.d.ts'), path.join(nuxtDir, 'types', 'components.d.ts')];
  let found = false;
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    found = true;
    const baseDir = path.dirname(file);
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(
      /^\s*(?:export const )?['"]?([A-Z][\w$]*)['"]?: .*?import\("([^"]+)"\)\['([^']+)'\]/gm,
    )) {
      const [, name, spec, exported] = m;
      if (comps.has(name)) continue;
      const abs = path.resolve(baseDir, spec);
      const isLazy = name.startsWith('Lazy') && /LazyComponent</.test(m[0]);
      if (abs.includes(`${path.sep}node_modules${path.sep}`)) {
        comps.set(name, {
          source: '#components',
          imported: name,
          kind: 'named',
          builtin: true,
          lazy: isLazy,
        });
        continue;
      }
      if (isLazy) continue; // project Lazy* are handled by mapping to the eager component
      const note = /\.(client|server)\.vue$/.test(abs)
        ? 'client/server-only component imported directly'
        : undefined;
      if (exported === 'default') {
        // shadcn: ui/<name>/Foo.vue re-exported as `Foo` from ui/<name>/index.ts
        const dir = path.dirname(abs);
        const indexTs = path.join(dir, 'index.ts');
        if (path.basename(path.dirname(dir)) === 'ui' && fs.existsSync(indexTs)) {
          const idx = fs.readFileSync(indexTs, 'utf8');
          if (new RegExp(`\\bdefault as ${name}\\b|export \\{[^}]*\\b${name}\\b`).test(idx)) {
            comps.set(name, { source: projectSpecifier(dir, true), imported: name, kind: 'named', note });
            continue;
          }
        }
        const file = fs.existsSync(abs) ? abs : fs.existsSync(abs + '.vue') ? abs + '.vue' : abs;
        comps.set(name, { source: projectSpecifier(file, true), imported: 'default', kind: 'default', note });
      } else {
        comps.set(name, { source: projectSpecifier(abs, false), imported: exported, kind: 'named', note });
      }
    }
  }
  if (!found) throw new Error(`no components declaration in ${nuxtDir}; run \`npx nuxt prepare\``);
  return comps;
}

const fnMap = buildFunctionMap();
const compMap = buildComponentMap();

if (args['map-out']) {
  const out = {
    functions: Object.fromEntries([...fnMap].sort(([a], [b]) => a.localeCompare(b))),
    components: Object.fromEntries([...compMap].sort(([a], [b]) => a.localeCompare(b))),
  };
  fs.writeFileSync(path.resolve(args['map-out']), JSON.stringify(out, null, 2) + '\n');
}

// ---------------------------------------------------------------------------------------------
// Script analysis
// ---------------------------------------------------------------------------------------------

function isReferencePosition(node) {
  const p = node.parent;
  if (!p) return false;
  if ((ts.isPropertyAccessExpression(p) || ts.isQualifiedName(p)) && (p.name === node || p.right === node))
    return false;
  if (
    (ts.isPropertyAssignment(p) ||
      ts.isPropertyDeclaration(p) ||
      ts.isPropertySignature(p) ||
      ts.isMethodDeclaration(p) ||
      ts.isMethodSignature(p) ||
      ts.isGetAccessorDeclaration(p) ||
      ts.isSetAccessorDeclaration(p) ||
      ts.isEnumMember(p) ||
      ts.isNamedTupleMember(p) ||
      ts.isJsxAttribute(p)) &&
    p.name === node
  )
    return false;
  if (ts.isBindingElement(p) && p.propertyName === node) return false;
  if (
    ts.isImportSpecifier(p) ||
    ts.isImportClause(p) ||
    ts.isNamespaceImport(p) ||
    ts.isImportEqualsDeclaration(p)
  )
    return false;
  if (ts.isExportSpecifier(p)) return !p.parent.parent.moduleSpecifier && (p.propertyName ?? p.name) === node;
  if (ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p) || ts.isMetaProperty(p)) return false;
  if (ts.isImportTypeNode(p)) return false;
  return true;
}

function isTypePosition(node) {
  for (let n = node.parent, child = node; n; child = n, n = n.parent) {
    if (ts.isExpressionWithTypeArguments(n)) {
      const h = n.parent;
      if (ts.isHeritageClause(h) && h.token === ts.SyntaxKind.ExtendsKeyword && ts.isClassLike(h.parent))
        return false;
      return true;
    }
    if (ts.isTypeNode(n)) return true;
    if (ts.isStatement(n) || ts.isSourceFile(n)) return false;
    void child;
  }
  return false;
}

/**
 * Unresolved references to auto-imported names in one script body.
 * @returns {{needs: Map<string,{value:boolean,type:boolean,offset:number}>, sf, top: Set<string>, stringResolves: Array}}
 */
function analyzeScript(code, isJs, extraBound) {
  const { sf, checker } = makeProgram(ts, code, isJs);
  const needs = new Map();
  const SF = ts.SymbolFlags;
  const meaning = SF.Value | SF.Type | SF.Namespace | SF.Alias;
  const stringResolves = [];
  const visit = (node) => {
    if (ts.isIdentifier(node)) {
      const name = node.text;
      if (fnMap.has(name) && !MACROS.has(name) && !extraBound.has(name) && isReferencePosition(node)) {
        const inScope = checker.getSymbolsInScope(node, meaning).some((s) => s.name === name);
        if (!inScope) {
          const rec = needs.get(name) ?? { value: false, type: false, offset: node.getStart(sf) };
          if (isTypePosition(node)) rec.type = true;
          else rec.value = true;
          needs.set(name, rec);
        }
      }
    } else if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      /^(resolveComponent|resolveDynamicComponent)$/.test(node.expression.text) &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      stringResolves.push({ name: node.arguments[0].text, offset: node.getStart(sf) });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return { needs, sf, top: topLevelNames(ts, sf), stringResolves };
}

// ---------------------------------------------------------------------------------------------
// Import insertion
// ---------------------------------------------------------------------------------------------

const SOURCE_ORDER = (s) =>
  s === 'vue' ? 0 : s === 'pinia' ? 1 : s === '#imports' ? 2 : s === '#components' ? 3 : 4;

/** plan: Map<source, {defaults:Set<local>, named: Map<local,{imported,type}>}> */
function addToPlan(plan, source, local, imported, type) {
  if (!plan.has(source)) plan.set(source, { defaults: new Set(), named: new Map() });
  const p = plan.get(source);
  if (imported === 'default') p.defaults.add(local);
  else {
    const prev = p.named.get(local);
    p.named.set(local, { imported, type: prev ? prev.type && type : type });
  }
}

const specText = (local, { imported, type }, inTypeImport) =>
  `${type && !inTypeImport ? 'type ' : ''}${imported !== local ? `${imported} as ` : ''}${local}`;

/**
 * Edits (relative to `code`) that add the planned imports to a script body, merging into an existing
 * import from the same source when one exists.
 */
function importEdits(sf, code, plan, { emptyPrefix = '\n', emptySuffix = '\n' } = {}) {
  const edits = [];
  const imports = sf.statements.filter(ts.isImportDeclaration);
  const newStatements = [];
  for (const source of [...plan.keys()].sort(
    (a, b) => SOURCE_ORDER(a) - SOURCE_ORDER(b) || a.localeCompare(b),
  )) {
    const { defaults, named } = plan.get(source);
    const same = imports.filter(
      (d) => ts.isStringLiteral(d.moduleSpecifier) && d.moduleSpecifier.text === source,
    );
    for (const local of [...defaults].sort()) newStatements.push(`import ${local} from '${source}';`);
    let remaining = [...named.entries()].sort(([a], [b]) => a.localeCompare(b));
    if (!remaining.length) continue;
    const valueDecl = same.find(
      (d) =>
        d.importClause &&
        !d.importClause.isTypeOnly &&
        !(d.importClause.namedBindings && ts.isNamespaceImport(d.importClause.namedBindings)),
    );
    if (valueDecl) {
      const c = valueDecl.importClause;
      const txt = remaining.map(([l, s]) => specText(l, s, false)).join(', ');
      if (c.namedBindings && ts.isNamedImports(c.namedBindings)) {
        const els = c.namedBindings.elements;
        if (els.length) edits.push({ pos: els[els.length - 1].end, text: `, ${txt}` });
        else edits.push({ pos: c.namedBindings.getStart(sf) + 1, text: ` ${txt} ` });
      } else if (c.name) {
        edits.push({ pos: c.name.end, text: `, { ${txt} }` });
      }
      continue;
    }
    const typeDecl = same.find(
      (d) =>
        d.importClause?.isTypeOnly &&
        d.importClause.namedBindings &&
        ts.isNamedImports(d.importClause.namedBindings),
    );
    const typeOnly = remaining.filter(([, s]) => s.type);
    if (typeDecl && typeOnly.length) {
      const els = typeDecl.importClause.namedBindings.elements;
      const txt = typeOnly.map(([l, s]) => specText(l, s, true)).join(', ');
      if (els.length) edits.push({ pos: els[els.length - 1].end, text: `, ${txt}` });
      remaining = remaining.filter(([, s]) => !s.type);
      if (!remaining.length) continue;
    }
    if (remaining.every(([, s]) => s.type))
      newStatements.push(
        `import type { ${remaining.map(([l, s]) => specText(l, s, true)).join(', ')} } from '${source}';`,
      );
    else
      newStatements.push(
        `import { ${remaining.map(([l, s]) => specText(l, s, false)).join(', ')} } from '${source}';`,
      );
  }
  if (newStatements.length) {
    if (imports.length) {
      edits.push({ pos: imports[imports.length - 1].end, text: '\n' + newStatements.join('\n') });
    } else {
      edits.push({ pos: topInsertOffset(code), text: emptyPrefix + newStatements.join('\n') + emptySuffix });
    }
  }
  return edits;
}

/** Top of a module, after a shebang, triple-slash directives and `// @ts-` / eslint header comments. */
function topInsertOffset(code) {
  let pos = 0;
  const re = /^(#!.*|\/\/\/.*|\/\/ ?@ts-.*|\/\* eslint.*?\*\/|\/\/ eslint-disable.*)(\r?\n|$)/;
  for (;;) {
    const rest = code.slice(pos);
    const ws = rest.match(/^\s*/)[0];
    const m = rest.slice(ws.length).match(re);
    if (!m) return pos;
    pos += ws.length + m[0].length;
  }
}

function applyEdits(text, edits) {
  const sorted = edits.map((e, i) => ({ ...e, i })).sort((a, b) => b.pos - a.pos || b.i - a.i);
  let out = text;
  for (const e of sorted) out = out.slice(0, e.pos) + e.text + out.slice(e.pos);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Per-file processing
// ---------------------------------------------------------------------------------------------

const unsure = [];
const report = [];
const flag = (file, line, reason) =>
  unsure.push({ file: posix(path.relative(process.cwd(), file)), line, reason });

function planFromScriptNeeds(plan, needs, added) {
  for (const [name, rec] of needs) {
    const e = fnMap.get(name);
    const type = !rec.value || e.kind === 'type';
    addToPlan(plan, e.source, name, e.imported, type);
    added.push(`${type ? 'type ' : ''}${name} ← ${e.source}`);
  }
}

function processTs(file) {
  const code = fs.readFileSync(file, 'utf8');
  const { needs, sf, stringResolves } = analyzeScript(code, false, new Set());
  for (const r of stringResolves)
    flag(
      file,
      lineOf(code, r.offset),
      `resolveComponent('${r.name}') by string: import the component instead`,
    );
  if (!needs.size) return null;
  const plan = new Map();
  const added = [];
  planFromScriptNeeds(plan, needs, added);
  const out = applyEdits(code, importEdits(sf, code, plan, { emptyPrefix: '', emptySuffix: '\n\n' }));
  return { code: out, added };
}

function processVue(file) {
  const src = fs.readFileSync(file, 'utf8');
  const { descriptor, errors } = sfc.parse(src, { filename: file, ignoreEmpty: false });
  if (errors.length) {
    flag(file, errors[0].loc?.start.line ?? 1, `SFC parse error: ${errors[0].message}`);
    return null;
  }
  const { script, scriptSetup, template } = descriptor;
  const edits = [];
  const added = [];
  const isJs = (b) => !b.lang || b.lang === 'js' || b.lang === 'jsx';

  // Normal <script>: module-level code, its own references only.
  let scriptTop = new Set();
  let scriptRes = null;
  if (script) {
    scriptRes = analyzeScript(script.content, isJs(script), new Set());
    scriptTop = scriptRes.top;
  }
  let setupRes = null;
  if (scriptSetup) setupRes = analyzeScript(scriptSetup.content, isJs(scriptSetup), scriptTop);
  for (const [blk, res] of [
    [script, scriptRes],
    [scriptSetup, setupRes],
  ]) {
    if (!res) continue;
    for (const r of res.stringResolves)
      flag(
        file,
        blk.loc.start.line + lineOf(blk.content, r.offset) - 1,
        `resolveComponent('${r.name}') by string: import the component instead`,
      );
  }

  // Template needs.
  const templatePlan = new Map();
  if (template) {
    if (template.lang && template.lang !== 'html') {
      flag(file, template.loc.start.line, `template lang="${template.lang}" not analyzed`);
    } else {
      const bindings = new Set([...scriptTop, ...(setupRes ? setupRes.top : [])]);
      let t;
      try {
        t = analyzeTemplate(dom, template.content, bindings);
      } catch (e) {
        flag(file, template.loc.start.line, `template compile error: ${e.message}`);
      }
      if (t) {
        const tLine = (needle) => {
          const i = template.content.search(new RegExp(`[<\\s:"'(\\[{!]${needle.replace(/[$]/g, '\\$')}\\b`));
          return template.loc.start.line + lineOf(template.content, i < 0 ? 0 : i + 1) - 1;
        };
        for (const name of t.ctx) {
          if (name.startsWith('$') || MACROS.has(name) || !fnMap.has(name)) continue;
          const e = fnMap.get(name);
          if (e.kind === 'type') continue;
          addToPlan(templatePlan, e.source, name, e.imported, false);
          added.push(`${name} ← ${e.source} (template)`);
        }
        for (const tag of t.components) {
          if (tagIsBound(tag, bindings) || GLOBAL_COMPONENTS.has(tag)) continue;
          const local = pascal(tag);
          let e = compMap.get(local);
          if (!e && local.startsWith('Lazy') && compMap.has(local.slice(4))) {
            e = compMap.get(local.slice(4));
            flag(
              file,
              tLine(tag),
              `<${tag}>: lazy loading dropped, imported ${local.slice(4)} eagerly as ${local}`,
            );
          }
          if (!e) {
            flag(file, tLine(tag), `<${tag}>: unknown component (not in .nuxt components)`);
            continue;
          }
          if (e.note) flag(file, tLine(tag), `<${tag}>: ${e.note}`);
          addToPlan(templatePlan, e.source, local, e.kind === 'default' ? 'default' : e.imported, false);
          added.push(`<${local}> ← ${e.source}`);
        }
        for (const tag of t.dynamicComponents)
          flag(
            file,
            tLine(tag),
            `<component is="${tag}">: resolved by string at runtime, import it and bind :is`,
          );
      }
    }
  }

  // Script-level needs of the normal <script>.
  if (scriptRes && scriptRes.needs.size) {
    const plan = new Map();
    planFromScriptNeeds(plan, scriptRes.needs, added);
    for (const e of importEdits(scriptRes.sf, script.content, plan))
      edits.push({ ...e, pos: e.pos + script.loc.start.offset });
  }

  // <script setup>: its own needs + template needs.
  const setupPlan = new Map();
  if (setupRes) planFromScriptNeeds(setupPlan, setupRes.needs, added);
  for (const [source, p] of templatePlan) {
    for (const d of p.defaults) addToPlan(setupPlan, source, d, 'default', false);
    for (const [l, s] of p.named) addToPlan(setupPlan, source, l, s.imported, false);
  }
  if (setupPlan.size) {
    if (scriptSetup) {
      for (const e of importEdits(setupRes.sf, scriptSetup.content, setupPlan))
        edits.push({ ...e, pos: e.pos + scriptSetup.loc.start.offset });
    } else if (script) {
      flag(
        file,
        script.loc.start.line,
        'template needs imports but the file has only a non-setup <script> (Options API?): fix by hand',
      );
      // keep the normal script edits only
      const onlyScript = added.filter((a) => !a.includes('(template)') && !a.startsWith('<'));
      if (!edits.length) return null;
      return { code: applyEdits(src, edits), added: onlyScript };
    } else {
      const { sf } = makeProgram(ts, '', false);
      const body = importEdits(sf, '', setupPlan, { emptyPrefix: '', emptySuffix: '' })
        .map((e) => e.text)
        .join('\n');
      edits.push({ pos: 0, text: `<script setup lang="ts">\n${body}\n</script>\n\n` });
    }
  }
  if (!edits.length) return null;
  return { code: applyEdits(src, edits), added };
}

// ---------------------------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------------------------

let files;
if (args.files) {
  files = String(args.files)
    .split(/[,\n]/)
    .map((f) => f.trim())
    .filter(Boolean)
    .map((f) => (fs.existsSync(path.resolve(f)) ? path.resolve(f) : path.resolve(webDir, f)));
} else {
  files = listSourceFiles(webDir, srcDir);
}

const changed = [];
let importCount = 0;
for (const file of files) {
  let res = null;
  try {
    res = file.endsWith('.vue') ? processVue(file) : processTs(file);
  } catch (e) {
    flag(file, 1, `codemod error: ${e.message}`);
  }
  if (!res) continue;
  importCount += res.added.length;
  report.push({ file: posix(path.relative(process.cwd(), file)), added: res.added });
  if (WRITE) fs.writeFileSync(file, res.code);
  changed.push(file);
}

for (const r of report) console.log(`${r.file}\n  + ${r.added.join('\n  + ')}`);

if (WRITE && changed.length) {
  let root = webDir;
  while (root !== path.dirname(root) && !fs.existsSync(path.join(root, 'pnpm-workspace.yaml')))
    root = path.dirname(root);
  for (let i = 0; i < changed.length; i += 100) {
    const r = spawnSync('npx', ['prettier', '--write', '--log-level', 'warn', ...changed.slice(i, i + 100)], {
      cwd: root,
      stdio: 'inherit',
    });
    if (r.status !== 0) console.error('prettier failed on a batch (see above)');
  }
}

console.log(
  `\n${WRITE ? 'Changed' : 'Would change'} ${changed.length} of ${files.length} files, ${importCount} imports added.`,
);
console.log(`Map: ${fnMap.size} functions/types, ${compMap.size} components.`);
if (unsure.length) {
  console.log(`\nUnsure (${unsure.length}):`);
  for (const u of unsure) console.log(`  ${u.file}:${u.line}  ${u.reason}`);
}
