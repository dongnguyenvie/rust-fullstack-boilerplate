import { useErrorMessage } from '~/modules/graphql/use-error-message';
import type { AdminOperationError } from './admin-client';
import { useAdminFormat } from './admin-format';

/** ENG-97 with `ns = 'admin'`; `ADMIN_LOCKED` names when the lock ends in admin date format, `CLAIMED` who holds the item. */
export function useAdminErrorMessage() {
  const message = useErrorMessage('admin');
  const { formatDateTime } = useAdminFormat();
  return (error: AdminOperationError | null): string | null => {
    if (!error) return null;
    const until = typeof error.extras.until === 'string' ? formatDateTime(error.extras.until) : '';
    const claim = error.extras.claim as { moderatorName?: string } | null | undefined;
    return message(error, { until, name: claim?.moderatorName ?? '' });
  };
}
