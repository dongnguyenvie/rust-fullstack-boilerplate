/** An emailed code waiting to be typed (ACC-1, ACC-122). */
export interface EmailChallenge {
  email: string;
  challengeId: string;
  /** ISO time from which "Send a new code" is allowed (ACC-7). */
  resendAvailableAt: string;
}
