import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { useApiConfig } from './composables/use-api-config';
import type { ActionResult } from './graphql-errors';
import { postGraphQL, replyResult } from './post-graphql';

/**
 * One GraphQL call where the villus client is not there (ENG-431): it is
 * browser-only and installed after the first render, so server-rendered public
 * pages (legal text), route middleware and the public forms use this instead.
 * `headers` carries device and bearer headers when the caller has a session
 * (the support form, so a signed-in ticket is linked to the member).
 */
export async function apiRequest<TData, TVariables>(
  document: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
  headers?: Record<string, string>,
): Promise<ActionResult<TData>> {
  return replyResult(await postGraphQL(useApiConfig().graphqlUrl, document, variables, { headers }));
}
