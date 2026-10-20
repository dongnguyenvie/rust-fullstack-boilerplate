import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { print } from 'graphql';
import { ErrorCode } from '@repo/core';
import {
  apiFailure,
  failureFromError,
  WebErrorCode,
  type ActionResult,
  type GraphQLErrorLike,
} from './graphql-errors';

/**
 * The wire under every GraphQL call that does not go through villus (ENG-431):
 * `apiRequest` (public pages, middleware), `adminRequest` (admin console),
 * `callApi` (Nitro session routes) and the keepalive end-call. Browser and
 * server alike, so it uses the global `fetch` and reads nothing from Nuxt.
 */

export interface GraphQLReply<TData> {
  /** HTTP status; `null` when no response came back. */
  status: number | null;
  data: TData | null;
  errors: GraphQLErrorLike[];
}

export interface PostGraphQLOptions {
  headers?: Record<string, string>;
  /** Lets the request outlive an unloading page (CHA-120). */
  keepalive?: boolean;
}

/** One POST; never throws. The API answers GraphQL errors with 200 or 4xx bodies alike, so both are read. */
export async function postGraphQL<TData, TVariables>(
  url: string,
  document: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
  options: PostGraphQLOptions = {},
): Promise<GraphQLReply<TData>> {
  let response: Response;
  try {
    response = await globalThis.fetch(url, {
      method: 'POST',
      keepalive: options.keepalive,
      headers: { 'content-type': 'application/json', 'x-platform': 'web', ...options.headers },
      body: JSON.stringify({ query: print(document), variables: variables ?? {} }),
    });
  } catch {
    // fetch rejects only when no response came back.
    return { status: null, data: null, errors: [] };
  }
  try {
    const body = (await response.json()) as { data?: TData | null; errors?: GraphQLErrorLike[] };
    return { status: response.status, data: body.data ?? null, errors: body.errors ?? [] };
  } catch {
    // Not JSON (a proxy error page): no data, the status decides.
    return { status: response.status, data: null, errors: [] };
  }
}

/**
 * ENG-95 for a reply: its data, or the failure: the first error's code, a bare 429 as `RATE_LIMITED`,
 * no response or a 5xx without a GraphQL body as `NETWORK`, anything else `UNKNOWN`.
 */
export function replyResult<TData>(reply: GraphQLReply<TData>): ActionResult<TData> {
  const error = reply.errors[0];
  if (!error && reply.data) return { data: reply.data, failure: null };
  if (error) return { data: null, failure: failureFromError(error) };
  if (reply.status === 429) return { data: null, failure: apiFailure(ErrorCode.RATE_LIMITED) };
  const network = reply.status === null || reply.status >= 500;
  return { data: null, failure: apiFailure(network ? WebErrorCode.NETWORK : WebErrorCode.UNKNOWN) };
}
