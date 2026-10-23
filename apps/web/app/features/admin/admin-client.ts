import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { ErrorCode } from '@repo/core';
import { ROUTES } from '~/core/navigation/routes';
import { useApiConfig } from '~/core/graphql/composables/use-api-config';
import { hasErrorCode, HttpErrorCode, type ActionResult } from '~/core/graphql/graphql-errors';
import { postGraphQL, replyResult } from '~/core/graphql/post-graphql';
import { getAdminAccessToken, refreshAdminSession } from './session/admin-session';
import { useAdminSessionStore } from './session/admin-session-store';
import { navigateTo } from '#imports';

/**
 * GraphQL for the admin console. Separate from the member villus client on
 * purpose: it carries the admin access token, never the member one (ADM-1).
 * On `UNAUTHENTICATED` it refreshes once and retries; a rejected refresh
 * signs the admin out (see admin-session.ts). A call resolves to
 * `ActionResult<T>`: the data, or the failure with the API's code (ENG-95, ENG-302).
 * Only `features/admin*` call it (ENG-431).
 */

let graphqlUrl: string | null = null;

/** Read once inside the Nuxt context (the admin guard calls `initAdminClient`); calls made later reuse it. */
function adminGraphqlUrl(): string {
  return (graphqlUrl ??= useApiConfig().graphqlUrl);
}

export function initAdminClient() {
  adminGraphqlUrl();
}

function bearer(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** ADM-20: the API holds this admin until the password is changed; the guard keeps them on the account page. */
function holdForPasswordChange() {
  const store = useAdminSessionStore();
  if (!store.admin || store.admin.mustChangePassword) return;
  store.setAdmin({ ...store.admin, mustChangePassword: true });
  void navigateTo(ROUTES.admin.account);
}

export async function adminRequest<TData, TVariables>(
  document: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
): Promise<ActionResult<TData>> {
  const url = adminGraphqlUrl();
  let reply = await postGraphQL(url, document, variables, { headers: bearer(await getAdminAccessToken()) });
  if (reply.status === 401 || hasErrorCode(reply.errors, HttpErrorCode.UNAUTHENTICATED)) {
    if (await refreshAdminSession()) {
      reply = await postGraphQL(url, document, variables, {
        headers: bearer(useAdminSessionStore().accessToken),
      });
    }
  }
  const result = replyResult(reply);
  if (result.failure?.code === ErrorCode.PASSWORD_CHANGE_REQUIRED) holdForPasswordChange();
  return result;
}
