export const SUPPORT_NOTE_MAX = 2000;

/** APP-18: 5 requests per member (or per IP when signed out) per day. */
export const SUPPORT_RATE_LIMIT = { max: 5, windowSeconds: 24 * 60 * 60 } as const;

