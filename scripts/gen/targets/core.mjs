/**
 * `core:enum`: a value set a client needs (ENG-104, ENG-127, ENG-128). It lives in
 * `packages/core/src/enums/<area>.enum.ts`. Nothing else is edited: the API registers every export of
 * that folder for GraphQL (ENG-546) and both codegens map it to the core enum once schema.gql has it
 * (ENG-547).
 */
import { readdirSync } from 'node:fs';
import { appendLine } from '../lib/edit.mjs';
import { GenError, KEBAB, PASCAL, assertName, kebab, sentence, upperSnake } from '../lib/names.mjs';

const ENUMS = 'packages/core/src/enums';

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
    // Nothing else to wire: the API registration and the codegen mapping follow the declaration.
    plan.warn(`${name} is already declared in ${ENUMS}; nothing to write`);
  } else if (plan.exists(rel)) {
    plan.edit(rel, (text) => `${text.replace(/\s*$/, '')}\n\n${body}`);
  } else {
    plan.create(
      rel,
      `/**\n * ${sentence(area)} vocabularies. Stored as strings in the database and exposed as GraphQL enums by the API.\n */\n\n${body}`,
    );
    plan.edit(`${ENUMS}/index.ts`, (text) => appendLine(text, `export * from './${area}.enum';`));
  }

  plan.next('pnpm --filter @repo/core build   (api, web and mobile read core from dist)');
  plan.next(
    `type the column with /// @FieldType({ name: '${name}', from: '@repo/core', output: true, input: true }) (ENG-127)`,
  );
  // ENG-546, ENG-547: the API registers every core enum and both codegens map it once schema.gql has it.
  plan.next(
    'once a GraphQL field uses it: pnpm generate (schema.gql, then both codegens map it to the core enum)',
  );
}
