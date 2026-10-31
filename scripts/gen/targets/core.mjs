/**
 * `core:enum`: a value set a client needs (ENG-104, ENG-127, ENG-128). It lives in
 * `packages/core/src/enums/<area>.enum.ts` and is mirrored with the same strings in
 * `apps/api/internal/enum/<area>.go` (`pnpm --filter api check:enums`, ENG-574).
 */
import { readdirSync } from 'node:fs';
import { appendLine } from '../lib/edit.mjs';
import {
  GenError,
  KEBAB,
  PASCAL,
  assertName,
  kebab,
  pascal,
  sentence,
  snake,
  upperSnake,
} from '../lib/names.mjs';

const ENUMS = 'packages/core/src/enums';
const GO_ENUMS = 'apps/api/internal/enum';

/** The Go mirror of one enum: a string type, its constants and the `<Name>Values` list. */
function goEnum(name, values, area) {
  const consts = values.map((v) => `\t${name}${pascal(v.toLowerCase())} ${name} = "${v}"`).join('\n');
  const list = values.map((v) => `${name}${pascal(v.toLowerCase())}`).join(', ');
  return `// ${name} mirrors ${name} (packages/core enums/${area}.enum.ts).
type ${name} string

// ${name} values.
const (
${consts}
)

// ${name}Values lists every ${name}.
var ${name}Values = []${name}{${list}}
`;
}

/** Adds the Go mirror to `internal/enum/<area>.go`, creating the file with its mirror header. */
function addGoMirror(plan, name, values, area) {
  const rel = `${GO_ENUMS}/${snake(area)}.go`;
  const body = goEnum(name, values, area);
  if (!plan.exists(rel)) {
    plan.create(
      rel,
      `// Code mirrored from packages/core/src/enums/${area}.enum.ts; keep the values in sync.\n\npackage enum\n\n${body}`,
    );
    return;
  }
  plan.edit(rel, (text) =>
    new RegExp(`^type ${name} string$`, 'm').test(text) ? text : `${text.replace(/\s*$/, '')}\n\n${body}`,
  );
}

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
  } else {
    if (plan.exists(rel)) plan.edit(rel, (text) => `${text.replace(/\s*$/, '')}\n\n${body}`);
    else {
      plan.create(
        rel,
        `/**\n * ${sentence(area)} vocabularies. Stored as strings in the database; the API mirrors them in internal/enum.\n */\n\n${body}`,
      );
      plan.edit(`${ENUMS}/index.ts`, (text) => appendLine(text, `export * from './${area}.enum';`));
    }
    addGoMirror(plan, name, values, area);
  }

  plan.next('pnpm --filter @repo/core build   (web and mobile read core from dist)');
  plan.next(
    `type the field with enum.${name} and its values in the huma struct tag: enum:"${values.join(',')}" (ENG-127)`,
  );
}
