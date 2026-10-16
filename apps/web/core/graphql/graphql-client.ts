import { createClient, dedup, fetch as fetchPlugin, handleSubscriptions } from 'villus';
import { deviceHeaders } from '~/core/session/device';
import { getAccessToken, refreshSession } from '~/core/session/session';
import { useSessionStore } from '~/core/session/session-store';
import { hasErrorCode, HttpErrorCode, type GraphQLErrorLike } from './graphql-errors';
import { getSubscriptionClient } from './subscription-client';

function withHeaders(init: RequestInit | undefined, token: string | null): RequestInit {
  const headers = new Headers(init?.headers);
  for (const [name, value] of Object.entries(deviceHeaders())) headers.set(name, value);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  else headers.delete('Authorization');
  return { ...init, headers };
}

async function isUnauthenticated(response: Response): Promise<boolean> {
  if (response.status === 401) return true;
  try {
    const body = (await response.clone().json()) as { errors?: GraphQLErrorLike[] };
    return hasErrorCode(body.errors, HttpErrorCode.UNAUTHENTICATED);
  } catch {
    // Not a JSON body, so not a GraphQL auth error.
    return false;
  }
}

/**
 * Every HTTP operation goes through here: device headers, the access token
 * (refreshed first when near expiry), and on `UNAUTHENTICATED` one refresh and
 * one retry. A rejected refresh signs the member out (see session.ts).
 */
async function authorizedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const token = await getAccessToken();
  const response = await globalThis.fetch(input, withHeaders(init, token));
  if (!token || !(await isUnauthenticated(response))) return response;
  if (!(await refreshSession())) return response;
  return globalThis.fetch(input, withHeaders(init, useSessionStore().accessToken));
}

/** Subscriptions go over graphql-ws; signed out, they fail at once. */
const subscriptionForwarder = handleSubscriptions((operation) => ({
  subscribe(observer) {
    const client = getSubscriptionClient();
    if (!client) {
      observer.error?.(new Error('Subscriptions need a signed-in session'));
      return { unsubscribe: () => {} };
    }
    const dispose = client.subscribe(
      { query: operation.query, variables: operation.variables as Record<string, unknown> | undefined },
      {
        next: (result) => observer.next?.(result as Parameters<NonNullable<typeof observer.next>>[0]),
        error: (error) => observer.error?.(error),
        complete: () => observer.complete?.(),
      },
    );
    return { unsubscribe: dispose };
  },
}));

/**
 * The villus client for the member app (the admin console has `adminRequest`, ENG-431).
 * No `cache()` plugin: every query goes to the network, so no call sets a `cachePolicy`
 * (ENG-433); `dedup()` still merges identical requests in flight.
 */
export function createGraphQLClient(graphqlUrl: string) {
  return createClient({
    url: graphqlUrl,
    use: [subscriptionForwarder, dedup(), fetchPlugin({ fetch: authorizedFetch })],
  });
}
