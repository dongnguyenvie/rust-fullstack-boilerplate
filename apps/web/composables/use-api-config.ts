/**
 * Composable to build API URLs from runtime config.
 */

/**
 * Nuxt parses environment values before applying them, so
 * `NUXT_PUBLIC_USE_SSL=true` arrives as the boolean `true`, not the string
 * `'true'` — while the default declared in nuxt.config is the string `'false'`.
 * Comparing against one form alone silently falls back to http in production,
 * which a browser on an https page then blocks as mixed content.
 */
function isEnabled(value: unknown): boolean {
  return value === true || value === 'true';
}

/**
 * The endpoint is configured as a bare host so the protocol can be derived.
 * Someone setting a full URL is a common mistake and would otherwise produce
 * `https://https://…`, so a scheme that is present already wins.
 */
function splitEndpoint(endpoint: string, secure: boolean): { origin: string; wsOrigin: string } {
  const match = /^(https?):\/\/(.+)$/.exec(endpoint.trim());
  const scheme = match ? match[1] === 'https' : secure;
  const host = (match ? match[2] : endpoint.trim()).replace(/\/+$/, '');

  return {
    origin: `${scheme ? 'https' : 'http'}://${host}`,
    wsOrigin: `${scheme ? 'wss' : 'ws'}://${host}`,
  };
}

export function useApiConfig() {
  const config = useRuntimeConfig();
  const { origin, wsOrigin } = splitEndpoint(
    String(config.public.apiEndpoint ?? ''),
    isEnabled(config.public.useSsl),
  );

  return {
    /** Full GraphQL endpoint URL */
    graphqlUrl: `${origin}/graphql`,

    /** REST API base URL */
    restUrl: origin,

    /** WebSocket URL for subscriptions */
    wsUrl: `${wsOrigin}/graphql`,
  };
}
