import type { CodegenConfig } from '@graphql-codegen/cli';

/**
 * Types for the web app's GraphQL documents, generated from the API contract.
 *
 * The schema is the API's `autoSchemaFile` (apps/api/schema.gql, written by
 * `pnpm --filter api schema:generate` without starting the server — the
 * `codegen` script runs that first). Every query, mutation, subscription and
 * fragment lives in a `.graphql` file under graphql/<group>/, one group per API
 * module (ENG-131); no `graphql(...)` / gql documents in `.ts` or `.vue`
 * (`pnpm check:graphql`). The output goes to graphql/__generated__/ and the app
 * imports it through `~/graphql` (graphql/index.ts).
 */
const config: CodegenConfig = {
  schema: '../api/schema.gql',
  documents: ['graphql/**/*.graphql'],
  ignoreNoDocuments: true,
  generates: {
    'graphql/__generated__/': {
      preset: 'client',
      // Feature modules map API payloads into domain types in one place, so
      // masked fragment refs would only add unwrapping noise at every field.
      presetConfig: { fragmentMasking: false },
      config: {
        useTypeImports: true,
        scalars: { DateTime: 'string', JSON: 'unknown' },
        skipTypename: true,
        enumsAsTypes: false,
        namingConvention: {
          enumValues: 'keep',
        },
      },
    },
  },
};

export default config;
