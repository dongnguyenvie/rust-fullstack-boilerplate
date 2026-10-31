import { defineConfig } from 'orval';

/**
 * Service layer for the Go API, generated from `apps/api/openapi.yaml`
 * (`pnpm --filter api openapi`). Two outputs: the member app (member tags) and
 * the admin console (`admin-*` tags). Features call only the generated tag modules.
 */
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
const ADMIN_TAGS = [
  'admin-accounts',
  'admin-appconfig',
  'admin-audit',
  'admin-auth',
  'admin-metrics',
  'admin-moderation',
  'admin-notifications',
  'admin-subscriptions',
  'admin-support',
  'admin-users',
];

const INPUT = '../api/openapi.yaml';

/** The spec lacks the `id` path parameter on adminSetAccountRole (an API bug, reported in HF-4.1 Notes). */
function fixSpec(spec: any) {
  const op = spec.paths?.['/v1/admin/accounts/{id}/role']?.put;
  if (op && !op.parameters) {
    op.parameters = [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }];
  }
  // `legalDocument?locale=` and `LegalDocument.locale` share one enum name, which Orval emits twice.
  for (const methods of Object.values<any>(spec.paths ?? {})) {
    for (const op of Object.values<any>(methods)) {
      if (op?.operationId !== 'legalDocument') continue;
      for (const param of op.parameters ?? []) {
        if (param.name === 'locale' && param.schema?.enum) param.schema = { type: 'string' };
      }
    }
  }
  return spec;
}

function output(target: string, tags: string[]) {
  return {
    input: { target: INPUT, filters: { tags }, override: { transformer: fixSpec } },
    output: {
      mode: 'tags-split' as const,
      target: `app/core/api/__generated__/${target}/services.ts`,
      schemas: `app/core/api/__generated__/${target}/models`,
      client: 'vue-query' as const,
      httpClient: 'fetch' as const,
      clean: true,
      override: {
        mutator: { path: './app/core/api/client.ts', name: 'apiFetch' },
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  };
}

export default defineConfig({
  member: output('member', MEMBER_TAGS),
  admin: output('admin', ADMIN_TAGS),
});
