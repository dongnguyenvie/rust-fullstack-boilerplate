import type { CodegenConfig } from '@graphql-codegen/cli';

import { coreEnumValues } from '../../scripts/codegen-core-enums.mjs';

// Enums a client needs live in @repo/core (ENG-104): codegen types those fields with the core enum
// instead of generating its own union, so app code imports the enum from '@repo/core'. Which enums are
// mapped is computed from `CoreEnums` and schema.gql (ENG-547), never listed here.

// Schema is the file the API writes (`autoSchemaFile` / `pnpm --filter api schema:generate`).
// Every query, mutation, subscription and fragment lives in a `.graphql` file under
// src/graphql/<api-module>/{queries,mutations,subscriptions,fragments}.graphql (ENG-131, ENG-230,
// ENG-496). The output goes to src/graphql/__generated__/ and the app imports it through `@/graphql`
// (src/graphql/index.ts).
const config: CodegenConfig = {
  schema: '../api/schema.gql',
  documents: ['src/graphql/*/*.graphql'],
  ignoreNoDocuments: true,
  generates: {
    './src/graphql/__generated__/': {
      preset: 'client',
      presetConfig: { fragmentMasking: false },
      config: {
        useTypeImports: true,
        enumsAsTypes: true,
        enumValues: coreEnumValues(process.cwd()), // codegen runs in the app folder, like the paths here
        scalars: { DateTime: 'string', CalendarDate: 'string' },
      },
    },
  },
};

export default config;
