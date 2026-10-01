/** Toast for a call that could not start (CHA-109) or a switch that could not change; NOT_FOUND leaves the chat (CHA-103). */
export function callErrorKey(code: string): string {
  switch (code) {
    case 'CALLS_LOCKED':
      return 'calls.errors.locked';
    case 'CALL_BUSY':
      return 'calls.errors.busy';
    case 'RATE_LIMITED':
      return 'calls.errors.rateLimited';
    case 'NETWORK':
      return 'chat.errors.network';
    default:
      return 'calls.errors.generic';
  }
}
