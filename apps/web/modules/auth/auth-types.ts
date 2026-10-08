import type { RequestEmailOtpMutation, RequestPhoneOtpMutation } from '~/graphql';

/**
 * An emailed code waiting to be typed (ACC-1, ACC-122): the API's challenge
 * (`resendAvailableAt` is when "Send a new code" is allowed, ACC-7) plus the address.
 */
export type EmailChallenge = RequestEmailOtpMutation['requestEmailOtp']['challenge'] & { email: string };

/**
 * An SMS code waiting to be typed (ACC-150). `phone` is E.164 as sent, or the
 * national number plus `country`; shown back to the member.
 */
export type PhoneChallenge = RequestPhoneOtpMutation['requestPhoneOtp']['challenge'] & { phone: string; country: string };

export type CodeChallenge = EmailChallenge | PhoneChallenge;
