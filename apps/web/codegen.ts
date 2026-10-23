import { readFileSync, writeFileSync } from 'node:fs';
import type { CodegenConfig } from '@graphql-codegen/cli';

// Enums a client needs live in @repo/core (ENG-104): codegen re-exports the core enum from `~/graphql`
// instead of generating a copy, so a generated row and `~/graphql` carry the same enum object.
// `Locale` and `RoleName` stay generated: their core values (`en`, `super_admin`) are not the wire names.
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

/**
 * Types for the web app's GraphQL documents, generated from the API contract.
 *
 * The schema is the API's `autoSchemaFile` (apps/api/schema.gql, written by
 * `pnpm --filter api schema:generate` without starting the server — the
 * `codegen` script runs that first). Every query, mutation, subscription and
 * fragment lives in a `.graphql` file in the `graphql/` folder of the feature that
 * owns it, or in app/core/graphql/documents/ when it is app-wide (ENG-131); no
 * `graphql(...)` / gql documents in `.ts` or `.vue` (`pnpm check:graphql`). The output goes to app/graphql/__generated__/ and the app
 * imports it through `~/graphql` (app/graphql/index.ts).
 */
const config: CodegenConfig = {
  hooks: {
    // `useTypeImports` imports a mapped enum with `import type`, but the file re-exports it as a value
    // (`export { Gender }`), which verbatimModuleSyntax rejects; the app also needs the enum object.
    afterAllFileWrite: (...paths: string[]) => {
      for (const path of paths) {
        const src = readFileSync(path, 'utf8');
        const out = src.replace(/^import type (\{ \w+ \} from '@repo\/core';)$/gm, 'import $1');
        if (out !== src) writeFileSync(path, out);
      }
    },
  },
  schema: '../api/schema.gql',
  documents: ['app/features/*/graphql/*.graphql', 'app/core/graphql/documents/*.graphql'],
  ignoreNoDocuments: true,
  generates: {
    'app/graphql/__generated__/': {
      preset: 'client',
      // Feature modules map API payloads into domain types in one place, so
      // masked fragment refs would only add unwrapping noise at every field.
      presetConfig: { fragmentMasking: false },
      config: {
        useTypeImports: true,
        scalars: { CalendarDate: 'string', DateTime: 'string', JSON: 'unknown' },
        skipTypename: true,
        enumType: 'native',
        enumValues: Object.fromEntries(CORE_ENUMS.map((name) => [name, `@repo/core#${name}`])),
        namingConvention: {
          enumValues: 'keep',
        },
      },
    },
  },
};

export default config;
