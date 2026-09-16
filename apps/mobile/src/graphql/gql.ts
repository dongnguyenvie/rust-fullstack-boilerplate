/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  fragment AuthPayloadFields on AuthPayload {\n    accessToken\n    refreshToken\n    isNewUser\n    needsConsent\n    user {\n      id\n      email\n      name\n      status\n    }\n  }\n": typeof types.AuthPayloadFieldsFragmentDoc,
    "\n  mutation RequestEmailOtp($input: RequestEmailOtpInput!) {\n    requestEmailOtp(input: $input) {\n      challengeId\n      resendAvailableAt\n    }\n  }\n": typeof types.RequestEmailOtpDocument,
    "\n  mutation VerifyEmailOtp($input: VerifyEmailOtpInput!) {\n    verifyEmailOtp(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": typeof types.VerifyEmailOtpDocument,
    "\n  mutation SignInWithGoogle($input: SignInWithGoogleInput!) {\n    signInWithGoogle(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": typeof types.SignInWithGoogleDocument,
    "\n  mutation SignInWithApple($input: SignInWithAppleInput!) {\n    signInWithApple(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": typeof types.SignInWithAppleDocument,
    "\n  mutation AcceptConsent($input: ConsentInput!) {\n    acceptConsent(input: $input)\n  }\n": typeof types.AcceptConsentDocument,
    "\n  query LegalDocumentVersions {\n    legalDocumentVersions {\n      type\n      version\n    }\n  }\n": typeof types.LegalDocumentVersionsDocument,
    "\n  mutation RestoreAccount($input: RestoreAccountInput!) {\n    restoreAccount(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": typeof types.RestoreAccountDocument,
    "\n  fragment OnboardingMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    birthdayConfirmedAt\n    gender\n    interestedIn\n    onboarding {\n      completed\n      nextStep\n    }\n  }\n": typeof types.OnboardingMeFieldsFragmentDoc,
    "\n  query OnboardingMe {\n    me {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.OnboardingMeDocument,
    "\n  mutation UpdateOnboarding($input: UpdateOnboardingInput!) {\n    updateOnboarding(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.UpdateOnboardingDocument,
    "\n  mutation ConfirmBirthday($input: ConfirmBirthdayInput!) {\n    confirmBirthday(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.ConfirmBirthdayDocument,
    "\n  mutation UpdateLocation($input: UpdateLocationInput!) {\n    updateLocation(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.UpdateLocationDocument,
    "\n  mutation CompleteOnboarding {\n    completeOnboarding {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.CompleteOnboardingDocument,
    "\n  fragment PhotoFields on PhotoOutput {\n    id\n    url\n    position\n    width\n    height\n    moderationStatus\n  }\n": typeof types.PhotoFieldsFragmentDoc,
    "\n  query MyPhotos {\n    myPhotos {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": typeof types.MyPhotosDocument,
    "\n  mutation CreatePhotoUpload($input: CreatePhotoUploadInput!) {\n    createPhotoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n      }\n    }\n  }\n": typeof types.CreatePhotoUploadDocument,
    "\n  mutation ConfirmPhotoUpload($input: ConfirmPhotoUploadInput!) {\n    confirmPhotoUpload(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": typeof types.ConfirmPhotoUploadDocument,
    "\n  mutation DeletePhoto($input: PhotoIdInput!) {\n    deletePhoto(input: $input)\n  }\n": typeof types.DeletePhotoDocument,
    "\n  mutation SignOut {\n    signOut\n  }\n": typeof types.SignOutDocument,
};
const documents: Documents = {
    "\n  fragment AuthPayloadFields on AuthPayload {\n    accessToken\n    refreshToken\n    isNewUser\n    needsConsent\n    user {\n      id\n      email\n      name\n      status\n    }\n  }\n": types.AuthPayloadFieldsFragmentDoc,
    "\n  mutation RequestEmailOtp($input: RequestEmailOtpInput!) {\n    requestEmailOtp(input: $input) {\n      challengeId\n      resendAvailableAt\n    }\n  }\n": types.RequestEmailOtpDocument,
    "\n  mutation VerifyEmailOtp($input: VerifyEmailOtpInput!) {\n    verifyEmailOtp(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": types.VerifyEmailOtpDocument,
    "\n  mutation SignInWithGoogle($input: SignInWithGoogleInput!) {\n    signInWithGoogle(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": types.SignInWithGoogleDocument,
    "\n  mutation SignInWithApple($input: SignInWithAppleInput!) {\n    signInWithApple(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": types.SignInWithAppleDocument,
    "\n  mutation AcceptConsent($input: ConsentInput!) {\n    acceptConsent(input: $input)\n  }\n": types.AcceptConsentDocument,
    "\n  query LegalDocumentVersions {\n    legalDocumentVersions {\n      type\n      version\n    }\n  }\n": types.LegalDocumentVersionsDocument,
    "\n  mutation RestoreAccount($input: RestoreAccountInput!) {\n    restoreAccount(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": types.RestoreAccountDocument,
    "\n  fragment OnboardingMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    birthdayConfirmedAt\n    gender\n    interestedIn\n    onboarding {\n      completed\n      nextStep\n    }\n  }\n": types.OnboardingMeFieldsFragmentDoc,
    "\n  query OnboardingMe {\n    me {\n      ...OnboardingMeFields\n    }\n  }\n": types.OnboardingMeDocument,
    "\n  mutation UpdateOnboarding($input: UpdateOnboardingInput!) {\n    updateOnboarding(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": types.UpdateOnboardingDocument,
    "\n  mutation ConfirmBirthday($input: ConfirmBirthdayInput!) {\n    confirmBirthday(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": types.ConfirmBirthdayDocument,
    "\n  mutation UpdateLocation($input: UpdateLocationInput!) {\n    updateLocation(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": types.UpdateLocationDocument,
    "\n  mutation CompleteOnboarding {\n    completeOnboarding {\n      ...OnboardingMeFields\n    }\n  }\n": types.CompleteOnboardingDocument,
    "\n  fragment PhotoFields on PhotoOutput {\n    id\n    url\n    position\n    width\n    height\n    moderationStatus\n  }\n": types.PhotoFieldsFragmentDoc,
    "\n  query MyPhotos {\n    myPhotos {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": types.MyPhotosDocument,
    "\n  mutation CreatePhotoUpload($input: CreatePhotoUploadInput!) {\n    createPhotoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n      }\n    }\n  }\n": types.CreatePhotoUploadDocument,
    "\n  mutation ConfirmPhotoUpload($input: ConfirmPhotoUploadInput!) {\n    confirmPhotoUpload(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": types.ConfirmPhotoUploadDocument,
    "\n  mutation DeletePhoto($input: PhotoIdInput!) {\n    deletePhoto(input: $input)\n  }\n": types.DeletePhotoDocument,
    "\n  mutation SignOut {\n    signOut\n  }\n": types.SignOutDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment AuthPayloadFields on AuthPayload {\n    accessToken\n    refreshToken\n    isNewUser\n    needsConsent\n    user {\n      id\n      email\n      name\n      status\n    }\n  }\n"): (typeof documents)["\n  fragment AuthPayloadFields on AuthPayload {\n    accessToken\n    refreshToken\n    isNewUser\n    needsConsent\n    user {\n      id\n      email\n      name\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestEmailOtp($input: RequestEmailOtpInput!) {\n    requestEmailOtp(input: $input) {\n      challengeId\n      resendAvailableAt\n    }\n  }\n"): (typeof documents)["\n  mutation RequestEmailOtp($input: RequestEmailOtpInput!) {\n    requestEmailOtp(input: $input) {\n      challengeId\n      resendAvailableAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyEmailOtp($input: VerifyEmailOtpInput!) {\n    verifyEmailOtp(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"): (typeof documents)["\n  mutation VerifyEmailOtp($input: VerifyEmailOtpInput!) {\n    verifyEmailOtp(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignInWithGoogle($input: SignInWithGoogleInput!) {\n    signInWithGoogle(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"): (typeof documents)["\n  mutation SignInWithGoogle($input: SignInWithGoogleInput!) {\n    signInWithGoogle(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignInWithApple($input: SignInWithAppleInput!) {\n    signInWithApple(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"): (typeof documents)["\n  mutation SignInWithApple($input: SignInWithAppleInput!) {\n    signInWithApple(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AcceptConsent($input: ConsentInput!) {\n    acceptConsent(input: $input)\n  }\n"): (typeof documents)["\n  mutation AcceptConsent($input: ConsentInput!) {\n    acceptConsent(input: $input)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LegalDocumentVersions {\n    legalDocumentVersions {\n      type\n      version\n    }\n  }\n"): (typeof documents)["\n  query LegalDocumentVersions {\n    legalDocumentVersions {\n      type\n      version\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RestoreAccount($input: RestoreAccountInput!) {\n    restoreAccount(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"): (typeof documents)["\n  mutation RestoreAccount($input: RestoreAccountInput!) {\n    restoreAccount(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment OnboardingMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    birthdayConfirmedAt\n    gender\n    interestedIn\n    onboarding {\n      completed\n      nextStep\n    }\n  }\n"): (typeof documents)["\n  fragment OnboardingMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    birthdayConfirmedAt\n    gender\n    interestedIn\n    onboarding {\n      completed\n      nextStep\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query OnboardingMe {\n    me {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  query OnboardingMe {\n    me {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateOnboarding($input: UpdateOnboardingInput!) {\n    updateOnboarding(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateOnboarding($input: UpdateOnboardingInput!) {\n    updateOnboarding(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmBirthday($input: ConfirmBirthdayInput!) {\n    confirmBirthday(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  mutation ConfirmBirthday($input: ConfirmBirthdayInput!) {\n    confirmBirthday(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateLocation($input: UpdateLocationInput!) {\n    updateLocation(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateLocation($input: UpdateLocationInput!) {\n    updateLocation(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CompleteOnboarding {\n    completeOnboarding {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  mutation CompleteOnboarding {\n    completeOnboarding {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PhotoFields on PhotoOutput {\n    id\n    url\n    position\n    width\n    height\n    moderationStatus\n  }\n"): (typeof documents)["\n  fragment PhotoFields on PhotoOutput {\n    id\n    url\n    position\n    width\n    height\n    moderationStatus\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyPhotos {\n    myPhotos {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query MyPhotos {\n    myPhotos {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreatePhotoUpload($input: CreatePhotoUploadInput!) {\n    createPhotoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreatePhotoUpload($input: CreatePhotoUploadInput!) {\n    createPhotoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmPhotoUpload($input: ConfirmPhotoUploadInput!) {\n    confirmPhotoUpload(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ConfirmPhotoUpload($input: ConfirmPhotoUploadInput!) {\n    confirmPhotoUpload(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeletePhoto($input: PhotoIdInput!) {\n    deletePhoto(input: $input)\n  }\n"): (typeof documents)["\n  mutation DeletePhoto($input: PhotoIdInput!) {\n    deletePhoto(input: $input)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignOut {\n    signOut\n  }\n"): (typeof documents)["\n  mutation SignOut {\n    signOut\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;