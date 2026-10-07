/**
 * Domain events. Modules that keep member data listen to end matches, drop push
 * tokens or anonymise messages without the users module importing them.
 */
export const USER_EVENTS = {
  /** ACC-60: the member deleted their account (or was deleted as underage). */
  deleted: 'users.deleted',
  /** ACC-62: a deleted account was restored within the 30 days. */
  restored: 'users.restored',
  /** ACC-61: the purge job removed the member's data. */
  purged: 'users.purged',
  /** PRO-9: onboarding finished; status is now ACTIVE. */
  onboarded: 'users.onboarded',
} as const;

export interface UserLifecycleEvent {
  userId: string;
}
