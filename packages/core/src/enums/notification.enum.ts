/** notifications.md "Types": the kind of a push. Carried in queued jobs and push data; add values, never rename. */
export enum NotificationType {
  NEW_MATCH = 'new_match',
  NEW_MESSAGE = 'new_message',
  SUPER_LIKE = 'super_like',
  /** MAT-65: a match without messages ends in a few hours. */
  MATCH_EXPIRING = 'match_expiring',
  /** CHA-116: a video call rings. */
  INCOMING_CALL = 'incoming_call',
  /** CHA-117: a video call went unanswered. */
  MISSED_CALL = 'missed_call',
  /** NTF-27: a moderator or the automatic check decided the member's verification. */
  VERIFICATION_DECIDED = 'verification_decided',
}
