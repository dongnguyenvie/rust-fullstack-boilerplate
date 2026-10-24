/**
 * `core:enum`: a value set a client needs (ENG-104, ENG-127, ENG-128). It lives in
 * `packages/core/src/enums/<area>.enum.ts`, is registered once for GraphQL in
 * `@shared/enums/register-graphql-enums.ts`, and both codegen configs map it to the core enum.
 */
import { readdirSync } from 'node:fs';
import { appendLine, insertInBlock } from '../lib/edit.mjs';
import { GenError, KEBAB, PASCAL, assertName, kebab, sentence, upperSnake } from '../lib/names.mjs';

const ENUMS = 'packages/core/src/enums';
const REGISTER = 'apps/api/src/modules/@shared/enums/register-graphql-enums.ts';
const CODEGEN = ['apps/web/codegen.ts', 'apps/mobile/codegen.ts'];
const SCHEMA = 'apps/api/schema.gql';

export function coreEnum(plan, [name], flags) {
  assertName('enum name', name, PASCAL, 'BadgeKind');
  const area = flags.area ?? kebab(name).split('-')[0];
  assertName('--area', area, KEBAB, 'support');
  const values = (flags.values ?? 'TODO')
    .split(',')
    .map((v) => upperSnake(v.trim()))
    .filter(Boolean);
  if (!values.length) throw new GenError('--values is a comma-separated list (ACTIVE,ARCHIVED)');
  const description = flags.description ?? sentence(name);
  const rel = `${ENUMS}/${area}.enum.ts`;

  const body = `/** ${description} (TODO: spec reference). */\nexport enum ${name} {\n${values.map((v) => `  ${v} = '${v}',`).join('\n')}\n}\n`;
  const declared = [...readdirSync(plan.abs(ENUMS))].some((f) =>
    new RegExp(`export enum ${name}\\b`).test(plan.read(`${ENUMS}/${f}`)),
  );
  if (declared) {
    // A rerun only completes the wiring (registration, codegen mapping once the schema uses it).
    plan.warn(`${name} is already declared in ${ENUMS}; only the wiring is checked`);
  } else if (plan.exists(rel)) {
    plan.edit(rel, (text) => `${text.replace(/\s*$/, '')}\n\n${body}`);
  } else {
    plan.create(
      rel,
      `/**\n * ${sentence(area)} vocabularies. Stored as strings in the database and exposed as GraphQL enums by the API.\n */\n\n${body}`,
    );
    plan.edit(`${ENUMS}/index.ts`, (text) => appendLine(text, `export * from './${area}.enum';`));
  }

  // GraphQL registration (ENG-104): once, in the central file.
  plan.edit(REGISTER, (text) => {
    if (new RegExp(`registerEnumType\\(${name},`).test(text)) return text;
    const withImport = insertInBlock(
      text,
      /^import \{(?=[^}]*\} from '@repo\/core';)/m,
      `${name},`,
      (block) => new RegExp(`\\b${name}\\b`).test(block),
    );
    return `${withImport.replace(/\s*$/, '')}\nregisterEnumType(${name}, { name: '${name}', description: '${description.replace(/'/g, "\\'")}' });\n`;
  });

  // Codegen maps the GraphQL enum to the core one, so app code imports it from @repo/core. It
  // refuses a mapping for a type the schema does not have, so this waits until a field uses it.
  const inSchema = plan.exists(SCHEMA) && new RegExp(`^enum ${name} \\{`, 'm').test(plan.read(SCHEMA));
  for (const file of inSchema ? CODEGEN : []) {
    plan.edit(file, (text) => {
      const m = text.match(/const CORE_ENUMS = \[([\s\S]*?)\];/);
      if (!m) return (plan.warn(`CORE_ENUMS not found in ${file}; add '${name}'`), text);
      const names = [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]);
      if (names.includes(name)) return text;
      // Keep the existing order; the new name goes before the first one that sorts after it.
      const at = names.findIndex((n) => n.localeCompare(name) > 0);
      names.splice(at < 0 ? names.length : at, 0, name);
      return text.replace(m[0], `const CORE_ENUMS = [\n${names.map((n) => `  '${n}',`).join('\n')}\n];`);
    });
  }
  plan.next('pnpm --filter @repo/core build   (api, web and mobile read core from dist)');
  plan.next(
    `type the column with /// @FieldType({ name: '${name}', from: '@repo/core', output: true, input: true }) (ENG-127)`,
  );
  if (inSchema) plan.next('pnpm --filter web codegen && pnpm --filter mobile codegen');
  else
    plan.next(
      `once a GraphQL field uses it: pnpm check:dto (regenerates schema.gql), then rerun pnpm gen core:enum ${name} to add it to CORE_ENUMS of both codegen configs`,
    );
}
