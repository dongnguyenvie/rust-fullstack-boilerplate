import type { SupportCategory } from '@/graphql/graphql';

/** Form order; `SAFETY` shows a pointer to the report flow (APP-20). */
export const SUPPORT_CATEGORIES = ['ACCOUNT', 'BILLING', 'SAFETY', 'BUG', 'FEEDBACK', 'OTHER'] as const satisfies readonly SupportCategory[];

export function isSupportCategory(value: unknown): value is SupportCategory {
  return typeof value === 'string' && (SUPPORT_CATEGORIES as readonly string[]).includes(value);
}

/** APP-15: 10–2000 characters in the app (the API allows up to 4000). */
export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 2000;
