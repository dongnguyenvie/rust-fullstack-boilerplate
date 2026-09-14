import { createClient, defaultPlugins } from 'villus';
import { authHeaders } from './auth-token';

/**
 * Creates a villus GraphQL client.
 * The token is read from pinia-plugin-persistedstate storage (key: 'auth') to
 * avoid a circular Pinia dependency — see `auth-token.ts`, which is the single
 * place that knows where it lives.
 */
export function createGraphQLClient(graphqlUrl: string) {
  return createClient({
    url: graphqlUrl,
    use: [
      ({ opContext }) => {
        opContext.headers = { ...opContext.headers, ...authHeaders() };
      },
      ...defaultPlugins(),
    ],
  });
}
