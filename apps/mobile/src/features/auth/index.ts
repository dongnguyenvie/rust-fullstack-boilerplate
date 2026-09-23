export { isAppleAvailable } from './apple';
export { ConsentCheckboxes } from './consent-checkboxes';
export { authErrorMessage, readAuthError, type AuthError } from './errors';
export { openLegal, type LegalDocument } from '@/features/legal';
export { useAcceptConsent, useRequestEmailOtp, useRestoreAccount, useSocialSignIn, useVerifyEmailOtp } from './use-auth';
export { useAuthRoute, type AuthRoute } from './use-auth-route';
