#!/usr/bin/env node
// Lists every component tag in a .vue template that has no matching import or local registration.
// With component auto-registration off, such a tag renders as an unknown custom element at runtime and
// vue-tsc does not fail on it, so this check closes that gap.
//
//   node scripts/codemod/check-template-imports.mjs --web apps/web --src <dir>
//
// Exits 1 when any tag is missing. HTML/SVG elements and Vue built-ins are recognised by Vue's own
// template compiler; components registered globally by vue-i18n / vue-router are allowed.
import fs from 'node:fs';
import path from 'node:path';
import {
  GLOBAL_COMPONENTS,
  analyzeTemplate,
  lineOf,
  listSourceFiles,
  loadTools,
  localComponentRegistrations,
  makeProgram,
  parseArgs,
  tagIsBound,
  topLevelNames,
} from './lib.mjs';

const args = parseArgs(process.argv.slice(2));
if (!args.web || !args.src) {
  console.error('usage: check-template-imports.mjs --web <webDir> --src <srcDir relative to web>');
  process.exit(2);
}
const webDir = path.resolve(args.web);
const srcDir = path.resolve(webDir, args.src);
const { ts, sfc, dom } = loadTools(webDir);

const missing = [];
let checked = 0;
for (const file of listSourceFiles(webDir, srcDir).filter((f) => f.endsWith('.vue'))) {
  const src = fs.readFileSync(file, 'utf8');
  const rel = path.relative(process.cwd(), file);
  const { descriptor, errors } = sfc.parse(src, { filename: file });
  if (errors.length) {
    missing.push(`${rel}:1  SFC parse error: ${errors[0].message}`);
    continue;
  }
  const { script, scriptSetup, template } = descriptor;
  if (!template) continue;
  checked++;
  const bindings = new Set();
  for (const blk of [script, scriptSetup]) {
    if (!blk) continue;
    const { sf } = makeProgram(ts, blk.content, !blk.lang || blk.lang === 'js');
    for (const n of topLevelNames(ts, sf)) bindings.add(n);
    for (const n of localComponentRegistrations(ts, sf)) bindings.add(n);
  }
  let t;
  try {
    t = analyzeTemplate(dom, template.content, bindings);
  } catch (e) {
    missing.push(`${rel}:${template.loc.start.line}  template compile error: ${e.message}`);
    continue;
  }
  for (const tag of [...t.components, ...t.dynamicComponents]) {
    if (GLOBAL_COMPONENTS.has(tag) || tagIsBound(tag, bindings)) continue;
    const i = template.content.search(new RegExp(`<${tag}[\\s/>]`));
    const line = template.loc.start.line + lineOf(template.content, i < 0 ? 0 : i) - 1;
    missing.push(`${rel}:${line}  <${tag}> has no import`);
  }
}

if (missing.length) {
  console.log(
    `${missing.length} template component tag(s) without an import (${checked} templates checked):`,
  );
  for (const m of missing) console.log(`  ${m}`);
  process.exit(1);
}
console.log(`OK: every component tag in ${checked} templates is imported.`);
