import { readFileSync } from 'node:fs';
import { buildSchema, isNonNullType, type GraphQLField, type GraphQLObjectType } from 'graphql';

/**
 * GraphQL DTO naming check (engineering.md, "GraphQL naming"): every root operation takes
 * either no arguments or a single `input: <Op>Input!` and returns `<Op>Output` (`!` optional).
 * Reads the generated contract, so run `pnpm --filter api schema:generate` first.
 * Prints each violation and the total; exits 1 when there are any.
 */
const ALLOWED = new Set(['appStatus', 'gqlHealth']);

const schema = buildSchema(readFileSync('schema.gql', 'utf8'));
const roots: [string, GraphQLObjectType | null | undefined][] = [
  ['Query', schema.getQueryType()],
  ['Mutation', schema.getMutationType()],
  ['Subscription', schema.getSubscriptionType()],
];

const pascal = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

function violations(field: GraphQLField<unknown, unknown>): string[] {
  const op = pascal(field.name);
  const found: string[] = [];
  const [arg, ...rest] = field.args;
  if (arg && (rest.length > 0 || arg.name !== 'input' || String(arg.type) !== `${op}Input!`)) {
    const args = field.args.map((a) => `${a.name}: ${String(a.type)}`).join(', ');
    found.push(`args (${args}) should be (input: ${op}Input!)`);
  }
  const returned = isNonNullType(field.type) ? field.type.ofType : field.type;
  if (String(returned) !== `${op}Output`) {
    found.push(`returns ${String(field.type)}, should be ${op}Output`);
  }
  return found;
}

let total = 0;
let operations = 0;
for (const [kind, type] of roots) {
  for (const field of Object.values(type?.getFields() ?? {})) {
    if (kind === 'Query' && field.name.startsWith('__')) continue;
    operations += 1;
    if (ALLOWED.has(field.name)) continue;
    const found = violations(field);
    if (found.length) {
      total += 1;
      console.log(`${kind}.${field.name}: ${found.join('; ')}`);
    }
  }
}
console.log(`\n${total} of ${operations} operations violate the DTO naming convention.`);
process.exitCode = total > 0 ? 1 : 0;
