/** An emailed code waiting to be typed (ACC-1, ACC-122). */
export interface EmailChallenge {
  email: string;
  challengeId: string;
  /** ISO time from which "Send a new code" is allowed (ACC-7). */
  resendAvailableAt: string;
}

/** An SMS code waiting to be typed (ACC-150). */
export interface PhoneChallenge {
  /** E.164 as sent, or the national number plus `country`; shown back to the member. */
  phone: string;
  country: string;
  challengeId: string;
  resendAvailableAt: string;
}

export type CodeChallenge = EmailChallenge | PhoneChallenge;
