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
const imports = (text) => [...text.matchAll(/^(?:import|export)\s[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]);

for (const { rel, text } of files) {
  // ENG-374: colour values only in src/lib/colors.ts.
  if (rel !== 'src/lib/colors.ts') {
    const colour = /#[0-9A-Fa-f]{3,8}\b|\brgba?\(/.exec(text.replace(/^\s*(\/\/|\*).*$/gm, ''));
    if (colour) report(rel, 'ENG-374', `colour literal ${colour[0]}; use src/lib/colors.ts`);
  }

  // ENG-390: lib and components never import a feature.
  if (rel.startsWith('src/lib/') || rel.startsWith('src/components/')) {
    for (const from of imports(text)) if (from.startsWith('@/features')) report(rel, 'ENG-390', `imports ${from}`);
  }
}

if (problems.length) {
  console.error(`check:structure: ${problems.length} problem(s)\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`check:structure: ${files.length} files OK`);
