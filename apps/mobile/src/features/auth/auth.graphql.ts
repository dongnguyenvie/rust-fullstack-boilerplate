import { graphql } from '@/graphql';

export const AuthPayloadFields = graphql(`
  fragment AuthPayloadFields on AuthPayload {
    accessToken
    refreshToken
    isNewUser
    needsConsent
    user {
      id
      email
      name
      status
    }
  }
`);

export const RequestEmailOtpMutation = graphql(`
  mutation RequestEmailOtp($input: RequestEmailOtpInput!) {
    requestEmailOtp(input: $input) {
      challenge {
        challengeId
        resendAvailableAt
      }
    }
  }
`);

export const VerifyEmailOtpMutation = graphql(`
  mutation VerifyEmailOtp($input: VerifyEmailOtpInput!) {
    verifyEmailOtp(input: $input) {
      session {
        ...AuthPayloadFields
      }
    }
  }
`);

export const RequestPhoneOtpMutation = graphql(`
  mutation RequestPhoneOtp($input: RequestPhoneOtpInput!) {
    requestPhoneOtp(input: $input) {
      challenge {
        challengeId
        resendAvailableAt
      }
    }
  }
`);

export const VerifyPhoneOtpMutation = graphql(`
  mutation VerifyPhoneOtp($input: VerifyPhoneOtpInput!) {
    verifyPhoneOtp(input: $input) {
      session {
        ...AuthPayloadFields
      }
    }
  }
`);

export const PhoneCountriesQuery = graphql(`
  query PhoneCountries {
    phoneCountries {
      countries {
        code
        dialCode
      }
    }
  }
`);

export const SignInWithGoogleMutation = graphql(`
  mutation SignInWithGoogle($input: SignInWithGoogleInput!) {
    signInWithGoogle(input: $input) {
      session {
        ...AuthPayloadFields
      }
    }
  }
`);

export const SignInWithFacebookMutation = graphql(`
  mutation SignInWithFacebook($input: SignInWithFacebookInput!) {
    signInWithFacebook(input: $input) {
      session {
        ...AuthPayloadFields
      }
    }
  }
`);

export const SignInWithAppleMutation = graphql(`
  mutation SignInWithApple($input: SignInWithAppleInput!) {
    signInWithApple(input: $input) {
      session {
        ...AuthPayloadFields
      }
    }
  }
`);

export const AcceptConsentMutation = graphql(`
  mutation AcceptConsent($input: AcceptConsentInput!) {
    acceptConsent(input: $input) {
      ok
    }
  }
`);

export const LegalDocumentVersionsQuery = graphql(`
  query LegalDocumentVersions {
    legalDocumentVersions {
      type
      version
    }
  }
`);

export const RestoreAccountMutation = graphql(`
  mutation RestoreAccount($input: RestoreAccountInput!) {
    restoreAccount(input: $input) {
      ...AuthPayloadFields
    }
  }
`);

export const SubmitBanAppealMutation = graphql(`
  mutation SubmitBanAppeal($input: SubmitBanAppealInput!) {
    submitBanAppeal(input: $input) {
      id
      status
    }
  }
`);
