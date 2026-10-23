import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { preProcessFile } from 'typescript';

/**
 * API structure gate (engineering.md, "API structure", ENG-470..489). Reads every non-spec
 * `.ts` file under `src/` and fails on:
 *  - infra -> domain: `@core`, `@shared`, `@queue` (and `@generated-dto`) import a domain module;
 *  - deep import: a module imports another module other than through `@modules/<name>`
 *    (its `index.ts`), or imports itself through `@modules/<self>/…` instead of a relative path;
 *  - layer: a module imports a module that is not in a lower layer of LAYERS;
 *  - cycle: the module graph has a cycle (printed as a path);
 *  - unlisted: a domain module folder that is not in LAYERS.
 * Prints each violation and the total; exits 1 when there are any.
 */

/**
 * Module layer order, lowest first (ENG-471). A module may import only modules of a lower
 * layer; a reaction that runs the other way goes through an event or a port (ENG-473).
 */
const LAYERS: string[][] = [
  ['files', 'app-config'],
  ['users'],
  ['auth', 'photos'],
  ['profiles'],
  ['safety'],
  ['discovery', 'swipes', 'matches', 'subscriptions'],
  ['chats'],
  ['moderation', 'notifications', 'support'],
  ['admin'],
];

/** Infrastructure folders: they import each other and never a domain module (ENG-470). */
const INFRA = new Set(['@core', '@shared', '@queue', '@generated-dto']);

const SRC = resolve(__dirname, '../src');
const MODULES = join(SRC, 'modules');
const SKIP_DIRS = new Set([join(MODULES, '@core/prisma/generated')]);
const ALIASES: [string, string][] = [
  ['@core/', join(MODULES, '@core')],
  ['@queue/', join(MODULES, '@queue')],
  ['@shared/', join(MODULES, '@shared')],
  ['@modules/', MODULES],
  ['@generated-dto/', join(SRC, '@generated-dto')],
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (SKIP_DIRS.has(path)) continue;
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith('.ts') && !name.endsWith('.spec.ts') && !name.endsWith('.d.ts')) out.push(path);
  }
  return out;
}

/** Resolves an import specifier to a file or folder path under src, or null (a package). */
function resolveSpecifier(from: string, specifier: string): string | null {
  if (specifier.startsWith('.')) return resolve(dirname(from), specifier);
  for (const [prefix, target] of ALIASES) {
    if (specifier === prefix.slice(0, -1)) return target;
    if (specifier.startsWith(prefix)) return join(target, specifier.slice(prefix.length));
  }
  return null;
}

/** The folder that owns a path: a module name, an infra folder, or null (composition root). */
function ownerOf(path: string): string | null {
  const rel = relative(SRC, path).split(sep);
  if (rel[0] === '@generated-dto') return '@generated-dto';
  if (rel[0] !== 'modules' || rel.length < 2) return null;
  return rel[1] ?? null;
}

const layerOf = new Map<string, number>();
LAYERS.forEach((layer, i) => layer.forEach((name) => layerOf.set(name, i)));

const violations: string[] = [];
const graph = new Map<string, Set<string>>();
/** One example import per module edge, for the cycle report. */
const edgeExample = new Map<string, string>();

for (const name of readdirSync(MODULES)) {
  if (INFRA.has(name) || !statSync(join(MODULES, name)).isDirectory()) continue;
  if (!layerOf.has(name)) violations.push(`unlisted: module '${name}' is not in LAYERS (scripts/check-structure.ts)`);
}

for (const file of walk(SRC)) {
  const owner = ownerOf(file);
  if (!owner) continue;
  const where = relative(SRC, file);
  const { importedFiles } = preProcessFile(readFileSync(file, 'utf8'), true, true);
  for (const { fileName: specifier } of importedFiles) {
    const target = resolveSpecifier(file, specifier);
    if (!target) continue;
    const targetOwner = ownerOf(target);
    if (!targetOwner || targetOwner === owner) {
      if (targetOwner === owner && specifier.startsWith(`@modules/${owner}`)) {
        violations.push(`deep: ${where} imports its own module as '${specifier}'; use a relative path`);
      }
      continue;
    }
    if (INFRA.has(targetOwner)) continue;
    if (INFRA.has(owner)) {
      violations.push(`infra->domain: ${where} imports '${specifier}'`);
      continue;
    }
    if (specifier !== `@modules/${targetOwner}`) {
      violations.push(`deep: ${where} imports '${specifier}'; import '@modules/${targetOwner}' (its index.ts)`);
    } else if (!existsSync(join(MODULES, targetOwner, 'index.ts'))) {
      violations.push(`deep: ${where} imports '${specifier}' but ${targetOwner}/index.ts does not exist`);
    }
    const from = layerOf.get(owner);
    const to = layerOf.get(targetOwner);
    if (from !== undefined && to !== undefined && to >= from) {
      violations.push(
        `layer: ${where} imports '${targetOwner}' (layer ${to}) from '${owner}' (layer ${from}); only lower layers`,
      );
    }
    if (!graph.has(owner)) graph.set(owner, new Set());
    graph.get(owner)!.add(targetOwner);
    if (!edgeExample.has(`${owner}>${targetOwner}`)) edgeExample.set(`${owner}>${targetOwner}`, where);
  }
}

// Cycles: one report per strongly connected component, as the shortest path back to its start.
const seenCycle = new Set<string>();
for (const start of graph.keys()) {
  const queue: string[][] = [[start]];
  const visited = new Set([start]);
  while (queue.length) {
    const path = queue.shift()!;
    const last = path[path.length - 1]!;
    for (const next of graph.get(last) ?? []) {
      if (next === start) {
        const key = [...path].sort().join(',');
        if (!seenCycle.has(key)) {
          seenCycle.add(key);
          const hops = path.map((m, i) => `${m} (${edgeExample.get(`${m}>${path[i + 1] ?? start}`)})`);
          violations.push(`cycle: ${[...hops, start].join(' -> ')}`);
        }
        queue.length = 0;
        break;
      }
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }
}

for (const v of violations) console.log(v);
console.log(`\n${violations.length} API structure violations.`);
console.log(`Layers (lowest first): ${LAYERS.map((l) => l.join(' ')).join(' -> ')}`);
process.exitCode = violations.length > 0 ? 1 : 0;
