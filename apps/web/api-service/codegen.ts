import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: 'api-service/schema.gql',
  documents: ['api-service/modules/**/*.gql'],
  ignoreNoDocuments: true,
  generates: {
    'api-service/generated/': {
      preset: 'client',
      // Feature modules map API payloads into domain types in one place, so
      // masked fragment refs would only add unwrapping noise at every field.
      presetConfig: { fragmentMasking: false },
      config: {
        useTypeImports: true,
        scalars: { CalendarDate: 'string', LocalTime: 'string', LocalDateTime: 'string', DateTime: 'string' },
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
