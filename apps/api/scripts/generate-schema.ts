import 'reflect-metadata';
import '@shared/enums/register-graphql-enums';
import { NestFactory } from '@nestjs/core';
import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql';
import { lexicographicSortSchema, printSchema } from 'graphql';
import { readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DateTimeScalar } from '@shared/scalars/time.scalars';

const GENERATED_FILE_HEADER = [
  '# ------------------------------------------------------',
  '# THIS FILE WAS AUTOMATICALLY GENERATED (DO NOT MODIFY)',
  '# ------------------------------------------------------',
  '',
  '',
].join('\n');

/** Generate the contract without starting databases, queues or external integrations. */
async function main() {
  const root = resolve('src');
  const files = readdirSync(root, { recursive: true }).filter((file) =>
    String(file).endsWith('.resolver.ts'),
  );
  const modules = await Promise.all(
    files.map(async (file) => (await import(resolve(root, String(file)))) as Record<string, unknown>),
  );
  const resolvers = modules
    .flatMap((module) => Object.values(module))
    .filter(
      (value): value is (...args: never[]) => unknown =>
        typeof value === 'function' && value.name.endsWith('Resolver'),
    );
  const app = await NestFactory.createApplicationContext(GraphQLSchemaBuilderModule, { logger: false });
  try {
    const schema = await app.get(GraphQLSchemaFactory).create(resolvers, {
      scalarsMap: [{ type: Date, scalar: DateTimeScalar }],
    });
    // Match Nest GraphQL's `autoSchemaFile` output byte-for-byte. Keeping the
    // offline generator aligned with runtime generation makes schema drift a
    // meaningful contract failure instead of a header/newline false positive.
    writeFileSync('schema.gql', GENERATED_FILE_HEADER + printSchema(lexicographicSortSchema(schema)));
  } finally {
    await app.close();
  }
}
main().catch((error) => {
  console.error(error);
  if (/Cannot determine a GraphQL (output|input) type/.test(String(error))) {
    console.error(
      '\nschema:generate: a field type is not a GraphQL type. For an enum: a @repo/core enum registers itself ' +
        'when it is exported from packages/core/src/enums (ENG-546); an api-only enum needs registerEnumType ' +
        'right after its declaration (ENG-104).',
    );
  }
  process.exitCode = 1;
});
