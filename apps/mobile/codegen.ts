import type { CodegenConfig } from '@graphql-codegen/cli';

// Schema is the file the API writes (`autoSchemaFile` / `pnpm --filter api schema:generate`).
const config: CodegenConfig = {
  schema: '../api/schema.gql',
  documents: ['src/features/**/*.graphql.ts'],
  ignoreNoDocuments: true,
  generates: {
    './src/graphql/': {
      preset: 'client',
      presetConfig: { fragmentMasking: false },
      config: { useTypeImports: true, enumsAsTypes: true, scalars: { DateTime: 'string', CalendarDate: 'string' } },
    },
  },
};

export default config;
