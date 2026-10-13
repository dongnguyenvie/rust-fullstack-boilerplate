import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { print } from 'graphql';
import { ErrorCode } from '@repo/core';
import { ROUTES } from '~/config/routes';
import { resolveApiUrls } from '~/modules/graphql/api-url';
import {
  apiFailure,
  failureFromError,
  hasErrorCode,
  HttpErrorCode,
  WebErrorCode,
  type ActionResult,
  type GraphQLErrorLike,
} from '~/modules/graphql/graphql-errors';
import { getAdminAccessToken, refreshAdminSession } from './session/admin-session';
import { useAdminSessionStore } from './session/admin-session-store';

/**
 * GraphQL for the admin console. Separate from the member villus client on
 * purpose: it carries the admin access token, never the member one (ADM-1).
 * On `UNAUTHENTICATED` it refreshes once and retries; a rejected refresh
 * signs the admin out (see admin-session.ts). A call resolves to
 * `ActionResult<T>`: the data, or the failure with the API's code (ENG-95, ENG-302).
 */

let graphqlUrl: string | null = null;

/** Called once by the admin guard, which runs inside the Nuxt context. */
export function initAdminClient() {
  if (graphqlUrl) return;
  const config = useRuntimeConfig();
  graphqlUrl = resolveApiUrls(config.public.apiEndpoint, config.public.useSsl).graphqlUrl;
}

interface GraphQLBody<T> {
  data?: T | null;
  errors?: GraphQLErrorLike[];
}

async function post<T>(query: string, variables: unknown, token: string | null): Promise<{ status: number; body: GraphQLBody<T> }> {
  const response = await globalThis.fetch(graphqlUrl!, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-platform': 'web',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });
  let body: GraphQLBody<T> = {};
  try {
    body = (await response.json()) as GraphQLBody<T>;
  } catch {
    // Non-JSON (proxy error page): handled as a failed call below.
  }
  return { status: response.status, body };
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
  initAdminClient();
  const query = print(document);
  try {
    let result = await post<TData>(query, variables ?? {}, await getAdminAccessToken());
    if (result.status === 401 || hasErrorCode(result.body.errors, HttpErrorCode.UNAUTHENTICATED)) {
      if (await refreshAdminSession()) result = await post<TData>(query, variables ?? {}, useAdminSessionStore().accessToken);
    }
    const error = result.body.errors?.[0];
    if (error || !result.body.data) {
      const failure = failureFromError(error);
      if (failure.code === ErrorCode.PASSWORD_CHANGE_REQUIRED) holdForPasswordChange();
      return { data: null, failure };
    }
    return { data: result.body.data, failure: null };
  } catch {
    // fetch rejects only when no response came back.
    return { data: null, failure: apiFailure(WebErrorCode.NETWORK) };
  }
}
