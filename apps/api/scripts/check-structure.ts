import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { preProcessFile } from 'typescript';

/**
 * API structure gate (engineering.md, "API structure", ENG-470..488). Reads every non-spec
 * `.ts` file under `src/` and fails on:
 *  - infra -> domain: `@core`, `@shared` or `@jobs` imports a domain module; `@jobs/processors`
 *    is the top layer (ENG-487) and may import domain modules, through their barrels only;
 *  - deep import: a module imports another module other than through `@modules/<name>`
 *    (its `index.ts`), or imports itself through `@modules/<self>/…` instead of a relative path;
 *  - layer: a module imports a module that is not in a lower layer (`MODULE_LAYER`, ENG-471);
 *  - cycle: the module graph has a cycle (printed as a path);
 *  - unlisted: a domain module folder whose `<m>.module.ts` has no `MODULE_LAYER`;
 *  - jobs: a file outside `src/app.module.ts` (and the worker entry) imports `@jobs/processors`;
 *    a file outside `@jobs` imports `bullmq` or `@nestjs/bullmq`; anything imports `@nestjs/schedule`
 *    (recurring work is a `SCHEDULES` entry, ENG-103, ENG-486).
 * It also warns (without failing) on a service or resolver over SIZE_WARN_LINES (ENG-481).
 * `src/@generated-dto` is Prisma output (ENG-125): it is not checked, and importing it is free.
 * Prints each violation and the total; exits 1 when there are any.
 */

/**
 * Module layer order (ENG-471). Each module declares its own layer in `<module>/<module>.module.ts`
 * as `export const MODULE_LAYER = <number>;`; a module may import only modules of a lower number, so a
 * new module edits only its own folder. A reaction that runs the other way goes through an event or a
 * port (ENG-473). Default slots: 10 and 20 foundations, 30 `users`, 40..899 domain modules (step 10),
 * 900 `admin`.
 */
const LAYER_DECLARATION = /^export const MODULE_LAYER\s*=\s*(\d+)\s*;?\s*$/m;

/** A `*.service.ts` / `*.resolver.ts` longer than this is split by use case (ENG-481); a warning, not a failure. */
const SIZE_WARN_LINES = 450;

/** Infrastructure folders: they import each other and never a domain module (ENG-470). */
const INFRA = new Set(['@core', '@shared', '@jobs']);

const SRC = resolve(__dirname, '../src');
const MODULES = join(SRC, 'modules');
const SKIP_DIRS = new Set([join(MODULES, '@core/prisma/generated')]);
/** ENG-487: the workers; the top layer, imported only by the composition roots below. */
const PROCESSORS = join(MODULES, '@jobs', 'processors');
/** The files allowed to import `@jobs/processors` (ENG-487, ENG-488). */
const PROCESSORS_IMPORTERS = new Set([
  join(SRC, 'app.module.ts'),
  join(SRC, 'worker.ts'),
  join(SRC, 'worker.module.ts'),
]);
const ALIASES: [string, string][] = [
  ['@core/', join(MODULES, '@core')],
  ['@jobs/', join(MODULES, '@jobs')],
  ['@shared/', join(MODULES, '@shared')],
  ['@modules/', MODULES],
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

/** The folder that owns a path: a module name, an infra folder, or null (composition root, generated DTOs). */
const isUnder = (path: string, dir: string) => path === dir || path.startsWith(dir + sep);

function ownerOf(path: string): string | null {
  const rel = relative(SRC, path).split(sep);
  if (rel[0] !== 'modules' || rel.length < 2) return null;
  return rel[1] ?? null;
}

const layerOf = new Map<string, number>();

const violations: string[] = [];
const warnings: string[] = [];
const graph = new Map<string, Set<string>>();
/** One example import per module edge, for the cycle report. */
const edgeExample = new Map<string, string>();

for (const name of readdirSync(MODULES)) {
  if (INFRA.has(name) || !statSync(join(MODULES, name)).isDirectory()) continue;
  const moduleFile = join(MODULES, name, `${name}.module.ts`);
  const declared = existsSync(moduleFile) ? LAYER_DECLARATION.exec(readFileSync(moduleFile, 'utf8')) : null;
  if (declared) layerOf.set(name, Number(declared[1]));
  else
    violations.push(
      `unlisted: module '${name}' declares no layer; add 'export const MODULE_LAYER = <number>;' to ${name}/${name}.module.ts (ENG-471)`,
    );
}

for (const file of walk(SRC)) {
  const owner = ownerOf(file);
  const where = relative(SRC, file);
  const source = readFileSync(file, 'utf8');
  const { importedFiles } = preProcessFile(source, true, true);
  // ENG-484, ENG-486, ENG-487: queues, workers and schedules stay inside `@jobs`.
  for (const { fileName: specifier } of importedFiles) {
    if (specifier === '@nestjs/schedule' || specifier.startsWith('@nestjs/schedule/')) {
      violations.push(`jobs: ${where} uses @Cron ('${specifier}'); add a SCHEDULES entry instead`);
    } else if (/^(bullmq|@nestjs\/bullmq)(\/|$)/.test(specifier) && owner !== '@jobs') {
      violations.push(`jobs: ${where} imports ${specifier}; inject a <Lane>Producer from @jobs/producers`);
    } else {
      const target = resolveSpecifier(file, specifier);
      if (
        target &&
        isUnder(target, PROCESSORS) &&
        !isUnder(file, PROCESSORS) &&
        !PROCESSORS_IMPORTERS.has(file)
      ) {
        violations.push(
          `jobs: ${where} imports @jobs/processors; only src/app.module.ts and the worker entry may`,
        );
      }
    }
  }
  if (!owner) continue;
  if (/\.(service|resolver)\.ts$/.test(file)) {
    const lines = source.split('\n').length - (source.endsWith('\n') ? 1 : 0);
    if (lines > SIZE_WARN_LINES)
      warnings.push(
        `size: ${where} has ${lines} lines (over ${SIZE_WARN_LINES}); split it by use case (ENG-481)`,
      );
  }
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
    const topLayer = isUnder(file, PROCESSORS);
    if (INFRA.has(owner) && !topLayer) {
      violations.push(`infra->domain: ${where} imports '${specifier}'`);
      continue;
    }
    if (specifier !== `@modules/${targetOwner}`) {
      violations.push(
        `deep: ${where} imports '${specifier}'; import '@modules/${targetOwner}' (its index.ts)`,
      );
    } else if (!existsSync(join(MODULES, targetOwner, 'index.ts'))) {
      violations.push(`deep: ${where} imports '${specifier}' but ${targetOwner}/index.ts does not exist`);
    }
    if (topLayer) continue;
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

for (const w of warnings) console.log(`warning ${w}`);
if (warnings.length) console.log(`${warnings.length} size warnings (not failing).`);
for (const v of violations) console.log(v);
console.log(`\n${violations.length} API structure violations.`);
const byLayer = new Map<number, string[]>();
for (const [name, layer] of layerOf) byLayer.set(layer, [...(byLayer.get(layer) ?? []), name]);
const order = [...byLayer]
  .sort(([a], [b]) => a - b)
  .map(([layer, names]) => `${layer}: ${names.sort().join(' ')}`);
console.log(`Layers (lowest first): ${order.join(' -> ')}`);
process.exitCode = violations.length > 0 ? 1 : 0;
