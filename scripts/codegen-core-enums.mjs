/**
 * ENG-547: the GraphQL enums the web and mobile codegens map to `@repo/core` (`enumValues` →
 * `@repo/core#<Name>`), computed instead of kept by hand. An enum is mapped when `CoreEnums` (the
 * `packages/core/src/enums` barrel, ENG-546) exports one with its name whose every value equals its
 * key, and `apps/api/schema.gql` declares it with exactly those keys. So a core enum that is added,
 * removed or only on one side never breaks codegen, and `Locale` / `RoleName` (core values `en`,
 * `super_admin`, not the wire names) stay generated.
 *
 * Reads `@repo/core` from its `dist` and the schema `schema:generate` wrote: `pnpm generate` builds both.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCHEMA = join(REPO_ROOT, 'apps/api/schema.gql');

/**
 * Names of the mapped enums, sorted. `appDir` is the app whose `@repo/core` and `graphql` are read.
 * @param {string} appDir
 * @returns {string[]}
 */
export function coreEnumNames(appDir) {
  if (!existsSync(SCHEMA))
    throw new Error(`${SCHEMA} not found: run \`pnpm generate\` (or \`pnpm --filter api schema:generate\`)`);
  const require = createRequire(join(resolve(appDir), 'package.json'));
  const { CoreEnums } = require('@repo/core');
  if (!CoreEnums) throw new Error('@repo/core has no CoreEnums export: run `pnpm --filter @repo/core build`');
  const { Kind, parse } = require('graphql');
  const names = [];
  for (const def of parse(readFileSync(SCHEMA, 'utf8')).definitions) {
    if (def.kind !== Kind.ENUM_TYPE_DEFINITION) continue;
    const core = CoreEnums[def.name.value];
    if (!core || typeof core !== 'object') continue;
    const entries = Object.entries(core);
    if (!entries.every(([key, value]) => key === value)) continue;
    const wire = def.values?.map((value) => value.name.value) ?? [];
    if (wire.length === entries.length && wire.every((value) => value in core)) names.push(def.name.value);
  }
  return names.sort();
}

/**
 * The codegen `enumValues` config for the mapped enums.
 * @param {string} appDir
 * @returns {Record<string, string>}
 */
export function coreEnumValues(appDir) {
  return Object.fromEntries(coreEnumNames(appDir).map((name) => [name, `@repo/core#${name}`]));
}
