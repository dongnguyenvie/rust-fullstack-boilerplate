import type { CodegenConfig } from '@graphql-codegen/cli';

/**
 * Types for the web app's GraphQL documents, generated from the API contract.
 *
 * The schema is the API's `autoSchemaFile` (apps/api/schema.gql, written by
 * `pnpm --filter api schema:generate` without starting the server — the
 * `codegen` script runs that first). Documents live next to the feature that
 * uses them: `.graphql` files or `graphql(...)` calls under modules/ and pages/.
 */
const config: CodegenConfig = {
  schema: '../api/schema.gql',
  documents: ['modules/**/*.{graphql,ts,vue}', 'pages/**/*.vue', 'components/**/*.vue'],
  ignoreNoDocuments: true,
  generates: {
    'graphql/': {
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
