#!/usr/bin/env node
/**
 * Mobile structure gate (engineering.md "Mobile structure"): fails on a rule marked *checked* there.
 * Run with `pnpm --filter mobile check:structure`; part of `pnpm typecheck:all`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const posix = (path) => path.split(sep).join('/');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__generated__' ? [] : walk(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const files = [...walk(join(root, 'app')), ...walk(join(root, 'src'))].map((path) => ({
  rel: posix(relative(root, path)),
  text: readFileSync(path, 'utf8'),
}));

const problems = [];
const report = (rel, rule, message) => problems.push(`${rel}: ${message} (${rule})`);
const imports = (text) =>
  [...text.matchAll(/^(?:import|export)\s[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]);

const kebab = (name) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
const exported = (text) =>
  [...text.matchAll(/^export (?:default )?(?:async )?(?:function|const|class) ([A-Za-z_$][\w$]*)/gm)].map(
    (m) => m[1],
  );
/** Headless components that bridge the API to a store (ENG-370): they may call urql. */
const BRIDGES = /-events\.tsx$|\/purchase-sync\.tsx$|\/push-setup\.tsx$|\/app-status-gate\.tsx$/;
/** A context file holds its provider and its `useX` (ENG-392). */
const CONTEXTS = new Set(['src/components/toast.tsx', 'src/components/confirm-dialog.tsx']);
/** Files of sibling variants, named after the family (ENG-392). */
const FAMILIES = new Set([
  'src/features/discover/deck-states.tsx',
  'src/features/matches/likes-grid.tsx',
  'src/features/profile-card/profile-extras.tsx',
]);

for (const { rel, text } of files) {
  const name = rel
    .split('/')
    .pop()
    .replace(/\.(ts|tsx)$/, '');
  const from = imports(text);
  const inApp = rel.startsWith('app/');

  // ENG-374: colour values only in src/lib/colors.ts.
  if (rel !== 'src/lib/colors.ts') {
    const colour = /#[0-9A-Fa-f]{3,8}\b|\brgba?\(|color=["'](?:white|black)["']/.exec(
      text.replace(/^\s*(\/\/|\*).*$/gm, ''),
    );
    if (colour) report(rel, 'ENG-374', `colour literal ${colour[0]}; use src/lib/colors.ts`);
  }

  // ENG-390: lib and components never import a feature.
  if (rel.startsWith('src/lib/') || rel.startsWith('src/components/')) {
    for (const f of from) if (f.startsWith('@/features')) report(rel, 'ENG-390', `imports ${f}`);
  }

  // ENG-370: urql only in hooks, stores and bridges; app/ imports no document.
  if (/^import (?!type )[^;]*from 'urql'/m.test(text)) {
    const allowed =
      rel.startsWith('src/lib/') ||
      /\/use-[^/]+\.tsx?$/.test(rel) ||
      /-store\.ts$/.test(rel) ||
      BRIDGES.test(rel);
    if (!allowed) report(rel, 'ENG-370', 'imports urql; read and write through a use-*.ts hook');
  }
  if (inApp && /import \{[^}]*\b\w+Document\b[^}]*\} from '@\/graphql'/.test(text))
    report(rel, 'ENG-370', 'imports a GraphQL document');

  // ENG-371: one urql style.
  if (/\buseMutation\b/.test(text))
    report(rel, 'ENG-371', 'useMutation; use client.mutation with usePending');
  for (const m of text.matchAll(/useQuery\(\{[^]*?\}\)/g))
    if (!m[0].includes('requestPolicy')) report(rel, 'ENG-371', 'useQuery without a requestPolicy');

  // ENG-378: another feature only through its barrel; src/i18n merges each feature's messages (ENG-494).
  for (const f of from) {
    const deep = /^@\/features\/([^/]+)\/./.exec(f);
    const messages = rel.startsWith('src/i18n/') && /^@\/features\/[^/]+\/i18n\/(en|vi)$/.test(f);
    if (deep && !messages && !rel.startsWith(`src/features/${deep[1]}/`))
      report(rel, 'ENG-378', `imports ${f}; use @/features/${deep[1]}`);
  }

  // ENG-493: a message file holds messages only; nothing but src/i18n reads it.
  if (
    /^src\/(features\/[^/]+\/)?i18n\/(shell\/)?(en|vi)\.ts$/.test(rel) &&
    !rel.startsWith('src/i18n/en') &&
    !rel.startsWith('src/i18n/vi')
  )
    for (const f of from)
      if (f !== './en') report(rel, 'ENG-493', `imports ${f}; a message file imports only the type of ./en`);
  if (!rel.startsWith('src/i18n/'))
    for (const f of from)
      if (/\/i18n\/(en|vi)$/.test(f)) report(rel, 'ENG-493', `imports ${f}; read messages through t()`);

  // ENG-497: the brand (name, link scheme, storage-key prefix) is written only in src/lib/brand.ts and messages.
  if (rel !== 'src/lib/brand.ts' && !/^src\/(features\/[^/]+\/)?i18n\//.test(rel)) {
    const brand = /heart[ -]?flint|['"`]hf\./i.exec(text.replace(/^\s*(\/\/|\/\*|\*).*$/gm, ''));
    if (brand) report(rel, 'ENG-497', `brand value ${brand[0]}; use src/lib/brand.ts`);
  }

  // ENG-392: hook files are named after their hook, hooks live in hook, store or context files.
  const hooks = exported(text).filter((n) => /^use[A-Z]/.test(n));
  if (/^use-/.test(name)) {
    if (hooks.length !== 1 || kebab(hooks[0]) !== name)
      report(
        rel,
        'ENG-392',
        `exports ${hooks.join(', ') || 'no hook'}; a use-<name> file exports use<Name> only`,
      );
  } else if (hooks.length && !/-store$/.test(name) && !CONTEXTS.has(rel) && !inApp) {
    report(rel, 'ENG-392', `exports ${hooks.join(', ')} outside a use-*.ts / *-store.ts file`);
  }

  // ENG-375: module state in a store file.
  if (/\bcreateStore\(/.test(text) && !/-store$/.test(name) && rel !== 'src/lib/store.ts')
    report(rel, 'ENG-375', 'createStore outside a *-store.ts file');

  // ENG-392: a component file is named after its main export.
  if (rel.endsWith('.tsx') && !inApp && !/^use-/.test(name) && !CONTEXTS.has(rel) && !FAMILIES.has(rel)) {
    const components = exported(text).filter((n) => /^[A-Z]/.test(n));
    if (components.length && !components.some((n) => kebab(n) === name))
      report(rel, 'ENG-392', `exports ${components.join(', ')}; name the file after its main component`);
  }
}

if (problems.length) {
  console.error(
    `check:structure: ${problems.length} problem(s)\n${problems.map((p) => `  ${p}`).join('\n')}`,
  );
  process.exit(1);
}
console.log(`check:structure: ${files.length} files OK`);
