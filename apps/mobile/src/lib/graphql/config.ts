const base = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:7001').replace(/\/+$/, '');

/** GraphQL endpoint over HTTP. */
export const API_URL = `${base}/graphql`;

/** Same endpoint over WebSocket (`http` → `ws`, `https` → `wss`). */
export const WS_URL = API_URL.replace(/^http/, 'ws');
