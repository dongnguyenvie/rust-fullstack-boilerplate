/**
 * Reads one operation of a client's documents (`<graphql-dir>/<api-module>/<kind>.graphql`, ENG-131,
 * ENG-496), so `mobile:hook` and `web:composable` wire the document that is really there: its kind,
 * root field, variables and the shape of its payload (one named field, a page, or several).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadGraphql } from './graphql-doc.mjs';
import { GenError, pascal } from './names.mjs';

const KIND_FILES = ['queries', 'mutations', 'subscriptions'];

/**
 * `{ name, kind, field, rel, variables, payload, paged }` for operation `operation` (PascalCase name
 * or camelCase root field) in `dir`. `variables` are the names of its `$variables`; `payload` the
 * fields selected under the root field (empty for a scalar root or a fragment spread); `paged` is
 * true for a `{ data, pageInfo }` page (ENG-61).
 */
export function readClientOperation(plan, dir, operation, { generator }) {
  if (!operation || !/^[A-Za-z][A-Za-z0-9]*$/.test(operation))
    throw new GenError(`--operation is the operation name (CreateSample), got "${operation ?? ''}"`);
  const name = pascal(operation);
  const root = plan.abs(dir);
  const g = loadGraphql(plan.root);
  for (const module of existsSync(root) ? readdirSync(root) : []) {
    for (const file of KIND_FILES) {
      const rel = `${dir}/${module}/${file}.graphql`;
      if (!plan.exists(rel)) continue;
      const doc = g.parse(plan.read(rel));
      const def = doc.definitions.find((d) => d.kind === 'OperationDefinition' && d.name?.value === name);
      if (!def) continue;
      const rootField = def.selectionSet.selections.find((s) => s.kind === 'Field');
      if (!rootField) throw new GenError(`${name} in ${rel} selects no root field`);
      const payload = (rootField.selectionSet?.selections ?? [])
        .filter((s) => s.kind === 'Field' && s.name.value !== '__typename')
        .map((s) => s.name.value);
      const spreads = (rootField.selectionSet?.selections ?? []).some((s) => s.kind !== 'Field');
      return {
        name,
        kind: def.operation,
        field: rootField.name.value,
        rel,
        variables: (def.variableDefinitions ?? []).map((v) => v.variable.name.value),
        payload: spreads ? [] : payload,
        paged: payload.includes('data') && payload.includes('pageInfo'),
      };
    }
  }
  throw new GenError(
    `no operation ${name} in ${dir}/<api-module>/*.graphql: run pnpm gen ${generator} ${operation.charAt(0).toLowerCase()}${operation.slice(1)} first`,
  );
}

/** Whether codegen already wrote `<name>Document` (else the generator prints the codegen step). */
export function hasGeneratedDocument(plan, generatedFile, name) {
  const abs = join(plan.root, generatedFile);
  return existsSync(abs) && readFileSync(abs, 'utf8').includes(`export const ${name}Document `);
}

/** `Query` / `Mutation` / `Subscription`: the suffix codegen gives the operation's types. */
export const typeSuffix = (kind) => kind.charAt(0).toUpperCase() + kind.slice(1);

/**
 * The parameter and the `variables` object of an operation: `input: <Name>QueryVariables['input']`
 * and `{ input }` for the usual single `$input`; the whole variables object otherwise; nothing when
 * the operation takes none.
 */
export function operationParams(op, { getter = false } = {}) {
  const vars = `${op.name}${typeSuffix(op.kind)}Variables`;
  if (!op.variables.length) return { param: '', value: null, types: [], call: '' };
  if (op.variables.length === 1 && op.variables[0] === 'input')
    return getter
      ? {
          param: `input: () => ${vars}['input']`,
          value: '() => ({ input: input() })',
          types: [vars],
          call: 'input',
        }
      : { param: `input: ${vars}['input']`, value: '{ input }', types: [vars], call: 'input' };
  return getter
    ? { param: `variables: () => ${vars}`, value: 'variables', types: [vars], call: 'variables' }
    : { param: `variables: ${vars}`, value: 'variables', types: [vars], call: 'variables' };
}

/** The value a hook hands back: the single payload field, else the whole payload. */
export function payloadValue(op) {
  const single = op.payload.length === 1 && op.payload[0] !== 'ok' ? op.payload[0] : null;
  return single
    ? { key: single, path: `${op.field}.${single}` }
    : { key: op.field, path: op.field, whole: true };
}
