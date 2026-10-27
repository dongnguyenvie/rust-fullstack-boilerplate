/**
 * Builds a client document for an existing API operation from the API contract
 * (`apps/api/schema.gql`, written by `pnpm --filter api schema:generate`), so web and mobile
 * documents start from the real field names instead of a hand-typed guess (ENG-66, ENG-131, ENG-496).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { GenError, KEBAB, assertName, camel, pascal } from './names.mjs';

const SCHEMA = 'apps/api/schema.gql';
/** Object nesting the default selection expands; deeper objects are left for the author. */
const MAX_DEPTH = 2;

export function loadGraphql(root) {
  try {
    return createRequire(join(root, 'apps/api/package.json'))('graphql');
  } catch {
    throw new GenError('the `graphql` package is not installed under apps/api: run `pnpm install`');
  }
}

/** The domain module whose resolver declares `field` (`submitSupportRequest` → `support`). */
export function apiModuleOf(root, field) {
  const modules = join(root, 'apps/api/src/modules');
  const re = new RegExp(`^\\s*(async\\s+)?${field}\\s*\\(`, 'm');
  for (const name of readdirSync(modules)) {
    if (name.startsWith('@')) continue;
    const files = readdirSync(join(modules, name), { recursive: true }).map(String);
    for (const f of files.filter((f) => f.endsWith('.resolver.ts'))) {
      if (re.test(readFileSync(join(modules, name, f), 'utf8'))) return name;
    }
  }
  return null;
}

/** `{ document, field, kind, name }` for root field `field` (camelCase) or operation name (PascalCase). */
export function buildDocument(root, operation, plan) {
  if (!operation || !/^[A-Za-z][A-Za-z0-9]*$/.test(operation))
    throw new GenError(
      `operation must be the root field or operation name (submitSupportRequest), got "${operation ?? ''}"`,
    );
  if (!plan.exists(SCHEMA))
    throw new GenError(
      `${SCHEMA} not found: run \`pnpm --filter api schema:generate\` (the API must already have the operation)`,
    );
  const g = loadGraphql(root);
  const schema = g.buildSchema(plan.read(SCHEMA));
  const field = camel(operation);
  const roots = [
    ['query', schema.getQueryType()],
    ['mutation', schema.getMutationType()],
    ['subscription', schema.getSubscriptionType()],
  ];
  const found = roots.find(([, type]) => type?.getFields()[field]);
  if (!found) throw new GenError(`no Query, Mutation or Subscription field "${field}" in ${SCHEMA}`);
  const [kind, type] = found;
  const def = type.getFields()[field];

  const indent = (n) => '  '.repeat(n);
  const selection = (t, depth) => {
    const named = g.getNamedType(t);
    if (!g.isObjectType(named) && !g.isInterfaceType(named)) return null;
    const lines = [];
    for (const f of Object.values(named.getFields())) {
      if (f.args.some((a) => g.isNonNullType(a.type))) continue;
      const leaf = g.getNamedType(f.type);
      if (g.isLeafType(leaf)) lines.push(`${indent(depth + 2)}${f.name}`);
      else if (depth < MAX_DEPTH) {
        const inner = selection(f.type, depth + 1);
        if (inner) lines.push(`${indent(depth + 2)}${f.name} {\n${inner}\n${indent(depth + 2)}}`);
      }
    }
    return lines.length ? lines.join('\n') : `${indent(depth + 2)}__typename`;
  };

  const vars = def.args.map((a) => `$${a.name}: ${a.type}`);
  const args = def.args.map((a) => `${a.name}: $${a.name}`);
  const name = pascal(field);
  const body = selection(def.type, 0);
  const document = [
    `${kind} ${name}${vars.length ? `(${vars.join(', ')})` : ''} {`,
    `  ${field}${args.length ? `(${args.join(', ')})` : ''}${body ? ` {\n${body}\n  }` : ''}`,
    '}',
    '',
  ].join('\n');
  return { document, field, kind, name };
}

/** File per definition kind inside `<graphql-dir>/<api-module>/` (ENG-131, ENG-496). */
const KIND_FILE = { query: 'queries', mutation: 'mutations', subscription: 'subscriptions' };

/**
 * Builds the document for `operation` and appends it to `<dir>/<api-module>/<kind>.graphql`
 * (web `app/graphql`, mobile `src/graphql`; ENG-131, ENG-496): the module is the one whose resolver
 * declares the root field, `module` overrides it. Refuses a duplicate operation. Returns the file.
 */
export function addGraphqlDocument(plan, { dir, operation, module }) {
  const { document, field, kind, name } = buildDocument(plan.root, operation, plan);
  const apiModule = module ?? apiModuleOf(plan.root, field);
  if (!apiModule)
    throw new GenError(
      `no resolver under apps/api/src/modules declares ${field}: pass --module <api-module>`,
    );
  assertName('module', apiModule, KEBAB, 'support');
  const rel = `${dir}/${apiModule}/${KIND_FILE[kind]}.graphql`;
  if (plan.exists(rel)) {
    if (new RegExp(`\\b${kind}\\s+${name}\\b`).test(plan.read(rel)))
      throw new GenError(`${rel} already has ${name}`);
    plan.edit(rel, (text) => `${text.replace(/\s*$/, '')}\n\n${document}`);
  } else plan.create(rel, document);
  plan.next(`trim the selection in ${rel} to the fields the screen uses`);
  return { rel, name };
}
