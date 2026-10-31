import { defineConfig } from 'orval';

// Member operations only (the staff `admin-*` tags belong to the web admin console). The contract is
// `apps/api/openapi.yaml` (`pnpm --filter api openapi`); the output is gitignored and made by
// `pnpm --filter mobile api:generate`.
const MEMBER_TAGS = [
  'auth',
  'users',
  'profiles',
  'photos',
  'discovery',
  'swipes',
  'matches',
  'chats',
  'realtime',
  'safety',
  'moderation',
  'subscriptions',
  'notifications',
  'support',
  'appconfig',
];

export default defineConfig({
  api: {
    input: { target: '../api/openapi.yaml', filters: { tags: MEMBER_TAGS }, unsafeDisableValidation: true },
    output: {
      mode: 'tags-split',
      target: './src/core/api/__generated__',
      schemas: './src/core/api/__generated__/models',
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      namingConvention: 'kebab-case',
      override: {
        mutator: { path: './src/core/api/client.ts', name: 'apiFetch' },
        // The service returns the body; `apiFetch` throws an ApiRequestError on a non-2xx response.
        fetch: { includeHttpResponseReturnType: false },
        enumGenerationType: 'union',
      },
    },
    hooks: { afterAllFilesWrite: 'node scripts/dedupe-models.mjs' },
  },
});
