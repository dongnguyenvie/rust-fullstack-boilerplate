/** Error codes from profile.md that the profiles module raises. Text rules raise `TEXT_CONTACT_INFO` (PRO-74). */
export const PROFILE_ERRORS = {
  invalidInterest: 'INVALID_INTEREST',
  invalidAgeRange: 'INVALID_AGE_RANGE',
  invalidProfileField: 'INVALID_PROFILE_FIELD',
  invalidDistance: 'INVALID_DISTANCE',
  onboardingRequired: 'ONBOARDING_REQUIRED',
  pauseNotAllowed: 'PAUSE_NOT_ALLOWED',
  notFound: 'NOT_FOUND',
} as const;

export type ProfileErrorCode = (typeof PROFILE_ERRORS)[keyof typeof PROFILE_ERRORS];
