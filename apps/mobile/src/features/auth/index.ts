export { isAppleAvailable } from './apple';
export { isFacebookAvailable } from './facebook';
export { ConsentCheckboxes } from './consent-checkboxes';
export { authErrorMessage, readAuthError, type AuthError } from './errors';
export { openLegal, type LegalDocument } from '@/features/legal';
export { PhoneField, nationalDigits, type PhoneCountry } from './phone-field';
export {
  useAcceptConsent,
  usePhoneCountries,
  useRequestEmailOtp,
  useRequestPhoneOtp,
  useRestoreAccount,
  useSocialSignIn,
  useSubmitBanAppeal,
  useVerifyEmailOtp,
  useVerifyPhoneOtp,
} from './use-auth';
export { useAuthRoute, type AuthRoute } from './use-auth-route';
