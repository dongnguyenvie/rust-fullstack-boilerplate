import { print } from 'graphql';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { resolveApiUrls } from '~/modules/graphql/api-url';

interface GraphQLResponse<TData> {
  data?: TData | null;
  errors?: { message: string; extensions?: { code?: string } }[];
}

/** An API failure; `code` is the stable domain code when the API sent one. */
export class PublicApiError extends Error {
  constructor(
    message: string,
    readonly code: string | null = null,
    readonly status: number | null = null,
  ) {
    super(message);
  }
}

/**
 * One GraphQL call for the public pages. The villus client is browser-only and
 * installed after the first render, so server-rendered pages (legal text) and
 * route middleware cannot use it; this goes through `$fetch`, which works on
 * both sides. `headers` carries device and bearer headers when the caller has
 * a session (the support form, so a signed-in ticket is linked to the member).
 */
export async function publicQuery<TData, TVariables extends Record<string, unknown>>(
  document: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
  headers?: Record<string, string>,
): Promise<TData> {
  const config = useRuntimeConfig();
  const { graphqlUrl } = resolveApiUrls(config.public.apiEndpoint, config.public.useSsl);

  let response: GraphQLResponse<TData>;
  try {
    response = await $fetch<GraphQLResponse<TData>>(graphqlUrl, {
      method: 'POST',
      headers,
      body: { query: print(document), variables },
    });
  } catch (error) {
    // Non-2xx: the API still answers GraphQL errors as JSON (rate limit, validation).
    const { data: body, statusCode } = error as { data?: GraphQLResponse<TData>; statusCode?: number };
    const first = body?.errors?.[0];
    throw new PublicApiError(first?.message ?? 'API unreachable', first?.extensions?.code ?? null, statusCode ?? null);
  }

  if (response.errors?.length || !response.data) {
    const first = response.errors?.[0];
    throw new PublicApiError(first?.message ?? 'Empty response', first?.extensions?.code ?? null);
  }
  return response.data;
}
