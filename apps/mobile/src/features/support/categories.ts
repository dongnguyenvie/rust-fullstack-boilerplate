import type { SupportCategory } from '@/graphql';

/** Form order; `SAFETY` shows a pointer to the report flow (APP-20). */
export const SUPPORT_CATEGORIES = ['ACCOUNT', 'BILLING', 'SAFETY', 'BUG', 'FEEDBACK', 'OTHER'] as const satisfies readonly SupportCategory[];

export function isSupportCategory(value: unknown): value is SupportCategory {
  return typeof value === 'string' && (SUPPORT_CATEGORIES as readonly string[]).includes(value);
}
