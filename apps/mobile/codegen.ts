import type { CodegenConfig } from '@graphql-codegen/cli';

// Enums a client needs live in @repo/core (ENG-104): codegen types those fields with the core enum
// instead of generating its own union, so app code imports the enum from '@repo/core'.
const CORE_ENUMS = [
  'AuthProvider',
  'ConsumableKind',
  'DevicePlatform',
  'Diet',
  'Drinking',
  'EntitlementSource',
  'EntitlementStatus',
  'FacebookTokenKind',
  'FileFeatureType',
  'FileStatus',
  'Gender',
  'LegalDocumentType',
  'LookingFor',
  'MemberStatus',
  'OnboardingStep',
  'Pets',
  'PhotoModerationStatus',
  'Religion',
  'Smoking',
  'SubscriptionStore',
  'SubscriptionTier',
  'SwipeAction',
  'Workout',
  'Zodiac',
];

// Schema is the file the API writes (`autoSchemaFile` / `pnpm --filter api schema:generate`).
// Every query, mutation, subscription and fragment lives in a `.graphql` file under
// src/graphql/<group>/, one group per API module (ENG-230). The output goes to
// src/graphql/__generated__/ and the app imports it through `@/graphql` (src/graphql/index.ts).
const config: CodegenConfig = {
  schema: '../api/schema.gql',
  documents: ['src/graphql/**/*.graphql'],
  ignoreNoDocuments: true,
  generates: {
    './src/graphql/__generated__/': {
      preset: 'client',
      presetConfig: { fragmentMasking: false },
      config: {
        useTypeImports: true,
        enumsAsTypes: true,
        enumValues: Object.fromEntries(CORE_ENUMS.map((name) => [name, `@repo/core#${name}`])),
        scalars: { DateTime: 'string', CalendarDate: 'string' },
      },
    },
  },
};

export default config;
