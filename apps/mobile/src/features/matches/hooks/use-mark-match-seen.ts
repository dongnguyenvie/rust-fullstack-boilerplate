import { markMatchSeen } from '../matches-store';

/** MAT-12: the "new" dot goes out at once; the server call is fire-and-forget. */
export function useMarkMatchSeen() {
  return markMatchSeen;
}
