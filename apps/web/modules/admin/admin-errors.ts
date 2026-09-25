import type { AdminOperationError } from './admin-client';
import { useAdminFormat } from './admin-format';

/** Codes with their own message under `admin.errors.*`; anything else reads as `generic`. */
const KNOWN_CODES = [
  'INVALID_CREDENTIALS',
  'ADMIN_LOCKED',
  'INVALID_TOTP',
  'CHALLENGE_EXPIRED',
  'TOTP_ALREADY_ENROLLED',
  'WEAK_PASSWORD',
  'EMAIL_IN_USE',
  'SELF_CHANGE',
  'LAST_ADMIN',
  'NOT_FOUND',
  'FORBIDDEN',
  'CONFLICT',
  'RATE_LIMITED',
  'NETWORK',
  'PASSWORD_CHANGE_REQUIRED',
] as const;

/** The translated message for an admin API failure; `ADMIN_LOCKED` names when the lock ends. */
export function useAdminErrorMessage() {
  const { t } = useI18n();
  const { formatDateTime } = useAdminFormat();
  return (error: AdminOperationError | null): string | null => {
    if (!error) return null;
    const code = (KNOWN_CODES as readonly string[]).includes(error.code) ? error.code : 'generic';
    const until = typeof error.extensions.until === 'string' ? formatDateTime(error.extensions.until) : '';
    return t(`admin.errors.${code}`, { until });
  };
}
