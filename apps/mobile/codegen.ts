import type { CodegenConfig } from '@graphql-codegen/cli';

// Enums a client needs live in @repo/core (ENG-104): codegen types those fields with the core enum
// instead of generating its own union, so app code imports the enum from '@repo/core'.
const CORE_ENUMS = [
  'AdminMetric',
  'AdminStatus',
  'AppealDecision',
  'AppealStatus',
  'AuthProvider',
  'CallEndReason',
  'CallEventType',
  'CallStatus',
  'CampaignSegment',
  'CampaignStatus',
  'ClearableField',
  'ConsumableKind',
  'ContactKind',
  'DataExportStatus',
  'DevicePlatform',
  'Diet',
  'DismissReason',
  'Drinking',
  'EntitlementSource',
  'EntitlementStatus',
  'FacebookTokenKind',
  'FileFeatureType',
  'FileStatus',
  'Gender',
  'LegalDocumentType',
  'LookingFor',
  'MarketingConsentSource',
  'MemberConsentSource',
  'MemberStatus',
  'MemberVerificationStatus',
  'MessageKind',
  'MessageStatus',
  'MetricAggregation',
  'ModerationActionType',
  'ModerationDecision',
  'ModerationPriority',
  'OAuthClient',
  'OnboardingStep',
  'Pets',
  'PhotoModerationStatus',
  'PhotoReviewKind',
  'PhotoReviewStatus',
  'QueueItemType',
  'Religion',
  'ReportContext',
  'ReportDecision',
  'ReportReason',
  'ReportResolution',
  'ReportStatus',
  'Smoking',
  'SubscriptionStore',
  'SubscriptionTier',
  'SupportCategory',
  'SupportRequestStatus',
  'SwipeAction',
  'UserFlagType',
  'VerificationMethod',
  'VerificationPose',
  'Workout',
  'Zodiac',
];

// Schema is the file the API writes (`autoSchemaFile` / `pnpm --filter api schema:generate`).
// Every query, mutation, subscription and fragment lives in a `.graphql` file next to the feature
// that uses it, src/features/<feature>/graphql/<api-module>.graphql, or in src/lib/graphql/documents/
// when app-wide infrastructure uses it (ENG-230, ENG-496). The output goes to
// src/graphql/__generated__/ and the app imports it through `@/graphql` (src/graphql/index.ts).
const config: CodegenConfig = {
  schema: '../api/schema.gql',
  documents: ['src/features/*/graphql/*.graphql', 'src/lib/graphql/documents/*.graphql'],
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
