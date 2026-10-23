// Shared helpers for the web explicit-imports codemod and the template import check.
// Plain Node ESM; every parser is resolved from the web app (no extra dependencies).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      out._.push(a);
      continue;
    }
    const [k, inline] = a.slice(2).split('=', 2);
    if (inline !== undefined) out[k] = inline;
    else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) out[k] = argv[++i];
    else out[k] = true;
  }
  return out;
}

export function loadTools(webDir) {
  const req = createRequire(path.join(webDir, 'package.json'));
  const ts = req('typescript');
  const vueReq = createRequire(req.resolve('vue'));
  const sfc = vueReq('@vue/compiler-sfc');
  const dom = vueReq('@vue/compiler-dom');
  return { req, ts, sfc, dom };
}

const SKIP_DIRS = new Set([
  'node_modules',
  '.nuxt',
  '.output',
  '.data',
  'dist',
  '__generated__',
  'public',
  '.git',
]);

/** Every .vue / .ts file under srcDir, minus generated, declaration and Nitro server code. */
export function listSourceFiles(webDir, srcDir) {
  const excluded = new Set([path.join(webDir, 'server'), path.join(srcDir, 'server')]);
  const files = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (SKIP_DIRS.has(ent.name) || excluded.has(p)) continue;
        walk(p);
      } else if (/\.(vue|ts)$/.test(ent.name) && !ent.name.endsWith('.d.ts')) {
        files.push(p);
      }
    }
  };
  walk(srcDir);
  return files.sort();
}

export const camelize = (s) => s.replace(/-(\w)/g, (_, c) => (c ? c.toUpperCase() : ''));
export const pascal = (s) => {
  const c = camelize(s);
  return c.charAt(0).toUpperCase() + c.slice(1);
};

export const lineOf = (text, offset) => text.slice(0, Math.max(0, offset)).split('\n').length;

/**
 * Parse a script body with TypeScript inside a one-file program (no lib, no resolution), so that
 * name lookups only see what the file itself declares or imports.
 */
export function makeProgram(ts, code, isJs = false) {
  const fileName = isJs ? '/__virtual__.js' : '/__virtual__.ts';
  const sf = ts.createSourceFile(
    fileName,
    code,
    ts.ScriptTarget.Latest,
    true,
    isJs ? ts.ScriptKind.JS : ts.ScriptKind.TS,
  );
  const options = { noLib: true, noResolve: true, types: [], allowJs: true, target: ts.ScriptTarget.Latest };
  const host = {
    getSourceFile: (f) => (f === fileName ? sf : undefined),
    getDefaultLibFileName: () => '/lib.d.ts',
    writeFile: () => {},
    getCurrentDirectory: () => '/',
    getDirectories: () => [],
    fileExists: (f) => f === fileName,
    readFile: (f) => (f === fileName ? code : undefined),
    getCanonicalFileName: (f) => f,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
  };
  const program = ts.createProgram({ rootNames: [fileName], options, host });
  return { sf, checker: program.getTypeChecker() };
}

/** Names bound at module top level: imports and declarations (including destructured variables). */
export function topLevelNames(ts, sf) {
  const names = new Set();
  const addBinding = (n) => {
    if (!n) return;
    if (ts.isIdentifier(n)) names.add(n.text);
    else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n))
      for (const el of n.elements) if (!ts.isOmittedExpression(el)) addBinding(el.name);
  };
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && st.importClause) {
      const c = st.importClause;
      if (c.name) names.add(c.name.text);
      if (c.namedBindings) {
        if (ts.isNamespaceImport(c.namedBindings)) names.add(c.namedBindings.name.text);
        else for (const el of c.namedBindings.elements) names.add(el.name.text);
      }
    } else if (ts.isImportEqualsDeclaration(st)) names.add(st.name.text);
    else if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) addBinding(d.name);
    else if (
      (ts.isFunctionDeclaration(st) ||
        ts.isClassDeclaration(st) ||
        ts.isEnumDeclaration(st) ||
        ts.isInterfaceDeclaration(st) ||
        ts.isTypeAliasDeclaration(st)) &&
      st.name
    )
      names.add(st.name.text);
  }
  return names;
}

/** Keys of a normal <script>'s `components: { … }` option (local registration). */
export function localComponentRegistrations(ts, sf) {
  const names = new Set();
  const visit = (n) => {
    if (
      ts.isPropertyAssignment(n) &&
      n.name &&
      (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name)) &&
      n.name.text === 'components' &&
      ts.isObjectLiteralExpression(n.initializer)
    ) {
      for (const p of n.initializer.properties) {
        if (p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) names.add(p.name.text);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return names;
}

const VUE_TEMPLATE_BUILTINS = new Set([
  'component',
  'Component',
  'transition',
  'Transition',
  'transition-group',
  'TransitionGroup',
  'keep-alive',
  'KeepAlive',
  'slot',
  'template',
  'teleport',
  'Teleport',
  'suspense',
  'Suspense',
]);

/**
 * Compile a template with Vue's own compiler (real scope analysis: v-for, v-slot, etc.).
 * Returns component tags it would resolve at runtime and identifiers it reads from the
 * component context, both excluding everything in `bindings`.
 */
export function analyzeTemplate(dom, templateContent, bindings) {
  const bindingMetadata = {};
  for (const b of bindings) bindingMetadata[b] = 'setup-maybe-ref';
  const { code } = dom.compile(templateContent, {
    mode: 'module',
    prefixIdentifiers: true,
    hoistStatic: false,
    cacheHandlers: false,
    bindingMetadata,
    onError: (e) => {
      throw e;
    },
    onWarn: () => {},
  });
  const components = new Set();
  const dynamicComponents = new Set();
  const ctx = new Set();
  // Generated code, not source: these call shapes are fixed by @vue/compiler-core.
  for (const m of code.matchAll(/_resolveComponent\("([^"]+)"(?:, true)?\)/g)) {
    if (!VUE_TEMPLATE_BUILTINS.has(m[1])) components.add(m[1]);
  }
  for (const m of code.matchAll(/_resolveDynamicComponent\("([^"]+)"\)/g)) dynamicComponents.add(m[1]);
  for (const m of code.matchAll(/_ctx\.([A-Za-z_$][\w$]*)/g)) ctx.add(m[1]);
  for (const m of code.matchAll(/_ctx\["([^"]+)"\]/g)) ctx.add(m[1]);
  return { components, dynamicComponents, ctx };
}

// Registered globally by plugins the app always installs (vue-i18n, vue-router): no import needed.
export const GLOBAL_COMPONENTS = new Set([
  'i18n-t',
  'I18nT',
  'i18n-d',
  'I18nD',
  'i18n-n',
  'I18nN',
  'RouterLink',
  'router-link',
  'RouterView',
  'router-view',
]);

/** Does `name` (as a tag, any casing) resolve to one of the bindings, the way Vue resolves setup bindings? */
export function tagIsBound(tag, bindings) {
  return bindings.has(tag) || bindings.has(camelize(tag)) || bindings.has(pascal(tag));
}
