import type { CombinedError } from 'villus';
import { operationFailure } from '~/modules/auth/auth-errors';

/** What a block or report failure means for the dialog. */
export type SafetyOutcome = 'done' | 'gone' | 'detailsRequired' | 'rateLimited' | 'network' | 'generic';

export function safetyOutcome(error: CombinedError | null | undefined): SafetyOutcome {
  if (!error) return 'done';
  switch (operationFailure(error).code) {
    // The account is gone or the pair no longer shares the conversation: nothing left to protect from.
    case 'NOT_FOUND':
      return 'gone';
    case 'DETAILS_REQUIRED':
      return 'detailsRequired';
    case 'RATE_LIMITED':
      return 'rateLimited';
    case 'NETWORK':
      return 'network';
    default:
      return 'generic';
  }
}
