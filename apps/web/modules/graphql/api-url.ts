/**
 * Pure URL building for the API, shared by the browser (villus, graphql-ws) and
 * the Nuxt server routes under server/api/session — so it reads nothing from
 * Nuxt itself; callers pass the runtime config values in.
 */

export interface ApiUrls {
  /** Full GraphQL endpoint URL */
  graphqlUrl: string;
  /** REST API base URL */
  restUrl: string;
  /** WebSocket URL for subscriptions */
  wsUrl: string;
}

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
export function resolveApiUrls(apiEndpoint: unknown, useSsl: unknown): ApiUrls {
  const endpoint = String(apiEndpoint ?? '').trim();
  const match = /^(https?):\/\/(.+)$/.exec(endpoint);
  const secure = match ? match[1] === 'https' : isEnabled(useSsl);
  const host = (match ? match[2] : endpoint).replace(/\/+$/, '');
  const origin = `${secure ? 'https' : 'http'}://${host}`;

  return {
    graphqlUrl: `${origin}/graphql`,
    restUrl: origin,
    wsUrl: `${secure ? 'wss' : 'ws'}://${host}/graphql`,
  };
}
