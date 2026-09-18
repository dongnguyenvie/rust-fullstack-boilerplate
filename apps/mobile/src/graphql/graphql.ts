/* eslint-disable */
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  /** Calendar day YYYY-MM-DD, without time or timezone. */
  CalendarDate: { input: string; output: string; }
  /** Absolute instant. Input requires Z or an explicit offset; output is ISO 8601 UTC. */
  DateTime: { input: string; output: string; }
  /** The `JSON` scalar type represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
  JSON: { input: any; output: any; }
};

export type AccountDeletion = {
  __typename?: 'AccountDeletion';
  deletedAt: Scalars['DateTime']['output'];
  purgeAt: Scalars['DateTime']['output'];
};

/** Action recorded by the admin audit log */
export type AdminAuditAction =
  | 'APP_CONFIG_UPDATE'
  | 'LEGAL_DOCUMENT_PUBLISH'
  | 'PHOTO_APPROVE'
  | 'PHOTO_REJECT'
  | 'REPORT_RESOLVE'
  | 'ROLE_CREATE'
  | 'ROLE_DELETE'
  | 'ROLE_UPDATE'
  | 'SUPPORT_REQUEST_CLOSE'
  | 'USER_BAN'
  | 'USER_HIDE'
  | 'USER_PRIVILEGES_SET'
  | 'USER_RESTORE'
  | 'USER_ROLES_SET';

/** Entity type recorded by the admin audit log */
export type AdminAuditEntity =
  | 'APP_CONFIG'
  | 'LEGAL_DOCUMENT'
  | 'PHOTO'
  | 'REPORT'
  | 'ROLE'
  | 'SUPPORT_REQUEST'
  | 'USER';

/**
 * Append-only record of who changed what through an admin surface.
 * `beforeState`/`afterState` are redacted at write time — an audit log that
 * captures a member's phone number or message text has turned an accountability
 * control into a second copy of the data it was meant to protect.
 */
export type AdminAuditEvent = {
  __typename?: 'AdminAuditEvent';
  action: AdminAuditAction;
  actor?: Maybe<User>;
  actorId?: Maybe<Scalars['String']['output']>;
  /**
   * Hashed, not stored raw: enough to spot one actor across events without
   * keeping an identifier nobody needs to read back.
   */
  actorIpHash?: Maybe<Scalars['String']['output']>;
  afterState?: Maybe<Scalars['JSON']['output']>;
  beforeState?: Maybe<Scalars['JSON']['output']>;
  createdAt: Scalars['DateTime']['output'];
  entityId?: Maybe<Scalars['String']['output']>;
  entityType: AdminAuditEntity;
  id: Scalars['ID']['output'];
  /** Ties an audit row to the request and to any provider call it caused. */
  requestId?: Maybe<Scalars['String']['output']>;
  userAgentHash?: Maybe<Scalars['String']['output']>;
};

export type Admin_CreateRoleInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  permissionKeys?: Array<PermissionKey>;
};

export type Admin_GetDashboardStatsDataOutput = {
  __typename?: 'Admin_GetDashboardStatsDataOutput';
  data: GetDashboardStatsOutput;
};

export type Admin_GetUsersOutput = {
  __typename?: 'Admin_GetUsersOutput';
  data: Array<User>;
  meta: MetaOutput;
};

export type Admin_PermissionsPaginatedOutput = {
  __typename?: 'Admin_PermissionsPaginatedOutput';
  data: Array<Permission>;
  meta: MetaOutput;
};

export type Admin_RoleDataOutput = {
  __typename?: 'Admin_RoleDataOutput';
  data: Role;
};

export type Admin_RolesPaginatedOutput = {
  __typename?: 'Admin_RolesPaginatedOutput';
  data: Array<Role>;
  meta: MetaOutput;
};

export type Admin_SetRolePermissionsInput = {
  permissionKeys?: Array<PermissionKey>;
  roleId: Scalars['String']['input'];
};

export type Admin_UpdateRoleInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type Admin_UpdateUserPrivilegesDataOutput = {
  __typename?: 'Admin_UpdateUserPrivilegesDataOutput';
  data: User;
};

export type Admin_UpdateUserPrivilegesInput = {
  privileges: Array<Scalars['Int']['input']>;
  userId: Scalars['String']['input'];
};

export type AppConfigOutput = {
  __typename?: 'AppConfigOutput';
  latestVersionAndroid?: Maybe<Scalars['String']['output']>;
  latestVersionIos?: Maybe<Scalars['String']['output']>;
  maintenance: MaintenanceOutput;
  minVersionAndroid?: Maybe<Scalars['String']['output']>;
  minVersionIos?: Maybe<Scalars['String']['output']>;
  storeUrlAndroid?: Maybe<Scalars['String']['output']>;
  storeUrlIos?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
};

export type AppStatusOutput = {
  __typename?: 'AppStatusOutput';
  forceUpdate: Scalars['Boolean']['output'];
  maintenance: MaintenanceOutput;
  softUpdate: Scalars['Boolean']['output'];
  storeUrl?: Maybe<Scalars['String']['output']>;
};

export type AppleFullNameInput = {
  familyName?: InputMaybe<Scalars['String']['input']>;
  givenName?: InputMaybe<Scalars['String']['input']>;
};

export type AuthPayload = {
  __typename?: 'AuthPayload';
  accessToken: Scalars['String']['output'];
  accessTokenExpiresAt: Scalars['DateTime']['output'];
  isNewUser: Scalars['Boolean']['output'];
  needsConsent: Scalars['Boolean']['output'];
  refreshToken: Scalars['String']['output'];
  user: AuthUser;
};

/** How a member signs in */
export type AuthProvider =
  | 'APPLE'
  | 'EMAIL'
  | 'GOOGLE';

export type AuthUser = {
  __typename?: 'AuthUser';
  email: Scalars['String']['output'];
  id: Scalars['String']['output'];
  name?: Maybe<Scalars['String']['output']>;
  status: MemberStatus;
};

export type CloseSupportRequestInput = {
  id: Scalars['ID']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
  replyToMember?: InputMaybe<Scalars['Boolean']['input']>;
};

export type ConfirmBirthdayInput = {
  birthday: Scalars['CalendarDate']['input'];
};

export type ConfirmEmailChangeInput = {
  code: Scalars['String']['input'];
};

export type ConfirmPhotoUploadInput = {
  height: Scalars['Int']['input'];
  uploadId: Scalars['ID']['input'];
  width: Scalars['Int']['input'];
};

export type Consent = {
  __typename?: 'Consent';
  acceptedAt: Scalars['DateTime']['output'];
  appVersion?: Maybe<Scalars['String']['output']>;
  document: ConsentDocument;
  id: Scalars['ID']['output'];
  ip?: Maybe<Scalars['String']['output']>;
  platform?: Maybe<Scalars['String']['output']>;
  user: User;
  userAgent?: Maybe<Scalars['String']['output']>;
  userId: Scalars['String']['output'];
  version: Scalars['String']['output'];
};

/** Legal document a member consents to */
export type ConsentDocument =
  | 'PRIVACY'
  | 'TERMS';

export type ConsentInput = {
  privacyVersion: Scalars['String']['input'];
  termsVersion: Scalars['String']['input'];
};

export type CreatePhotoUploadInput = {
  contentType: Scalars['String']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreatePresignedUploadInput = {
  contentType: Scalars['String']['input'];
  expiresIn?: InputMaybe<Scalars['Int']['input']>;
  featureType: FileFeatureType;
  fileSize: Scalars['Int']['input'];
  filename: Scalars['String']['input'];
  folder?: InputMaybe<Scalars['String']['input']>;
  isPublic?: Scalars['Boolean']['input'];
};

export type DeckCard = {
  __typename?: 'DeckCard';
  age?: Maybe<Scalars['Int']['output']>;
  bio?: Maybe<Scalars['String']['output']>;
  company?: Maybe<Scalars['String']['output']>;
  distanceKm?: Maybe<Scalars['Int']['output']>;
  firstName?: Maybe<Scalars['String']['output']>;
  gender?: Maybe<Gender>;
  heightCm?: Maybe<Scalars['Int']['output']>;
  interests: Array<Scalars['String']['output']>;
  jobTitle?: Maybe<Scalars['String']['output']>;
  lookingFor?: Maybe<LookingFor>;
  photos: Array<PhotoOutput>;
  school?: Maybe<Scalars['String']['output']>;
  superLikedYou: Scalars['Boolean']['output'];
  userId: Scalars['ID']['output'];
};

export type DeckWidened = {
  __typename?: 'DeckWidened';
  age: Scalars['Boolean']['output'];
  distance: Scalars['Boolean']['output'];
};

export type DeleteAccountInput = {
  reason?: InputMaybe<Scalars['String']['input']>;
};

export type DeviceInput = {
  appVersion?: InputMaybe<Scalars['String']['input']>;
  deviceId: Scalars['String']['input'];
  deviceName?: InputMaybe<Scalars['String']['input']>;
  platform: DevicePlatform;
};

/** Client platform of a session */
export type DevicePlatform =
  | 'ANDROID'
  | 'IOS'
  | 'WEB';

export type DiscoveryDeck = {
  __typename?: 'DiscoveryDeck';
  cards: Array<DeckCard>;
  exhausted: Scalars['Boolean']['output'];
  nextCursor?: Maybe<Scalars['String']['output']>;
  paused: Scalars['Boolean']['output'];
  widened?: Maybe<DeckWidened>;
};

export type DiscoverySettingsOutput = {
  __typename?: 'DiscoverySettingsOutput';
  ageMax: Scalars['Int']['output'];
  ageMin: Scalars['Int']['output'];
  maxDistanceKm: Scalars['Int']['output'];
  showGenders: Array<Gender>;
  widenWhenEmpty: Scalars['Boolean']['output'];
};

export type EmailChangeRequest = {
  __typename?: 'EmailChangeRequest';
  expiresAt: Scalars['DateTime']['output'];
  resendAvailableAt: Scalars['DateTime']['output'];
};

export type EmailOtpChallenge = {
  __typename?: 'EmailOtpChallenge';
  challengeId: Scalars['String']['output'];
  resendAvailableAt: Scalars['DateTime']['output'];
};

export type FileDataOutput = {
  __typename?: 'FileDataOutput';
  data: FileOutput;
};

/** Feature surface an uploaded file belongs to */
export type FileFeatureType =
  | 'CHAT_PHOTO'
  | 'PROFILE_PHOTO';

export type FileIdInput = {
  id: Scalars['String']['input'];
};

export type FileOutput = {
  __typename?: 'FileOutput';
  bucket: Scalars['String']['output'];
  contentType: Scalars['String']['output'];
  etag?: Maybe<Scalars['String']['output']>;
  featureType: FileFeatureType;
  id: Scalars['String']['output'];
  isPublic: Scalars['Boolean']['output'];
  key: Scalars['String']['output'];
  originalName: Scalars['String']['output'];
  size: Scalars['Int']['output'];
  status: FileStatus;
  url?: Maybe<Scalars['String']['output']>;
};

/** Lifecycle of an uploaded file */
export type FileStatus =
  | 'ATTACHED'
  | 'DELETED'
  | 'PENDING'
  | 'UPLOADED';

/** Member gender, also used for who to meet */
export type Gender =
  | 'MAN'
  | 'NONBINARY'
  | 'WOMAN';

export type GetDashboardStatsOutput = {
  __typename?: 'GetDashboardStatsOutput';
  activeUsers: Scalars['Int']['output'];
  totalRoles: Scalars['Int']['output'];
  totalUsers: Scalars['Int']['output'];
};

export type Identity = {
  __typename?: 'Identity';
  /** APPLE only: the client id (bundle or services id) the token was issued to; needed to revoke. */
  clientId?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  email?: Maybe<Scalars['String']['output']>;
  emailVerified: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  provider: AuthProvider;
  /** Lower-cased email for EMAIL, the provider `sub` for GOOGLE / APPLE. */
  providerUserId: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  user: User;
  userId: Scalars['String']['output'];
};

export type IdentityIdInput = {
  id: Scalars['String']['input'];
};

export type LegalDocumentOutput = {
  __typename?: 'LegalDocumentOutput';
  content: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  locale: LegalLocale;
  publishedAt: Scalars['DateTime']['output'];
  type: LegalDocumentType;
  version: Scalars['String']['output'];
};

/** Versioned legal document */
export type LegalDocumentType =
  | 'COMMUNITY_GUIDELINES'
  | 'PRIVACY'
  | 'TERMS';

export type LegalDocumentVersionOutput = {
  __typename?: 'LegalDocumentVersionOutput';
  publishedAt?: Maybe<Scalars['DateTime']['output']>;
  type: LegalDocumentType;
  version?: Maybe<Scalars['String']['output']>;
};

/** Language of a legal document */
export type LegalLocale =
  | 'EN'
  | 'VI';

export type LinkAppleIdentityInput = {
  authorizationCode?: InputMaybe<Scalars['String']['input']>;
  identityToken: Scalars['String']['input'];
  rawNonce: Scalars['String']['input'];
};

export type LinkGoogleIdentityInput = {
  idToken: Scalars['String']['input'];
};

/** UI and email language */
export type Locale =
  | 'EN'
  | 'VI';

/** What a member is looking for */
export type LookingFor =
  | 'LONG_TERM'
  | 'NEW_FRIENDS'
  | 'NOT_SURE'
  | 'SHORT_TERM';

export type MaintenanceOutput = {
  __typename?: 'MaintenanceOutput';
  enabled: Scalars['Boolean']['output'];
  endsAt?: Maybe<Scalars['DateTime']['output']>;
  messageEn?: Maybe<Scalars['String']['output']>;
  messageVi?: Maybe<Scalars['String']['output']>;
};

export type Me = {
  __typename?: 'Me';
  birthday?: Maybe<Scalars['CalendarDate']['output']>;
  birthdayConfirmedAt?: Maybe<Scalars['DateTime']['output']>;
  email: Scalars['String']['output'];
  firstName?: Maybe<Scalars['String']['output']>;
  gender?: Maybe<Gender>;
  id: Scalars['ID']['output'];
  interestedIn: Array<Gender>;
  lat?: Maybe<Scalars['Float']['output']>;
  lng?: Maybe<Scalars['Float']['output']>;
  locale: Locale;
  locationUpdatedAt?: Maybe<Scalars['DateTime']['output']>;
  onboarding: OnboardingStatus;
  onboardingCompletedAt?: Maybe<Scalars['DateTime']['output']>;
  status: MemberStatus;
  timeZone: Scalars['String']['output'];
};

export type MemberIdentity = {
  __typename?: 'MemberIdentity';
  createdAt: Scalars['DateTime']['output'];
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  provider: AuthProvider;
};

export type MemberSession = {
  __typename?: 'MemberSession';
  createdAt: Scalars['DateTime']['output'];
  deviceId: Scalars['String']['output'];
  deviceName?: Maybe<Scalars['String']['output']>;
  id: Scalars['String']['output'];
  isCurrent: Scalars['Boolean']['output'];
  lastUsedAt: Scalars['DateTime']['output'];
  platform: DevicePlatform;
};

/** Member account lifecycle status */
export type MemberStatus =
  | 'ACTIVE'
  | 'BANNED'
  | 'DELETED'
  | 'HIDDEN'
  | 'ONBOARDING'
  | 'PAUSED'
  | 'SUSPENDED';

export type MetaOutput = {
  __typename?: 'MetaOutput';
  limit: Scalars['Int']['output'];
  page: Scalars['Int']['output'];
  total: Scalars['Int']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
  acceptConsent: Scalars['Boolean']['output'];
  /** Assign a role to a user */
  admin_assignRoleToUser: Admin_RoleDataOutput;
  /** Create a new role */
  admin_createRole: Admin_RoleDataOutput;
  /** Soft-delete a role */
  admin_deleteRole: Admin_RoleDataOutput;
  /** Remove a role from a user */
  admin_removeRoleFromUser: Admin_RoleDataOutput;
  /** Make this the role granted to new self-signups */
  admin_setDefaultRole: Admin_RoleDataOutput;
  /** Replace a role's permission set */
  admin_setRolePermissions: Admin_RoleDataOutput;
  /** Update a role */
  admin_updateRole: Admin_RoleDataOutput;
  admin_updateUserPrivileges: Admin_UpdateUserPrivilegesDataOutput;
  closeSupportRequest: SupportRequestOutput;
  completeOnboarding: Me;
  confirmBirthday: Me;
  confirmEmailChange: Scalars['String']['output'];
  confirmFileUpload: FileDataOutput;
  confirmPhotoUpload: PhotoDataOutput;
  createPhotoUpload: PhotoUploadDataOutput;
  createPresignedUpload: PresignedUploadDataOutput;
  deleteAccount: AccountDeletion;
  deleteFile: Scalars['Boolean']['output'];
  deletePhoto: Scalars['Boolean']['output'];
  linkAppleIdentity: MemberIdentity;
  linkGoogleIdentity: MemberIdentity;
  pauseProfile: MyProfile;
  publishLegalDocument: LegalDocumentOutput;
  refreshSession: AuthPayload;
  reorderPhotos: PhotoListOutput;
  requestEmailChange: EmailChangeRequest;
  requestEmailOtp: EmailOtpChallenge;
  resendTwoFactorEmail: ResendTwoFactorEmailOutput;
  restoreAccount: AuthPayload;
  resumeProfile: MyProfile;
  revokeSession: Scalars['Boolean']['output'];
  rewind: RewindResult;
  signIn: SignInDataOutput;
  signInWithApple: AuthPayload;
  signInWithGoogle: AuthPayload;
  signOut: Scalars['Boolean']['output'];
  signOutEverywhere: Scalars['Boolean']['output'];
  submitSupportRequest: SupportRequestOutput;
  swipe: SwipeResult;
  twoFactorDisable: TwoFactorResultOutput;
  twoFactorSetupInit: TwoFactorSetupInitOutput;
  twoFactorSetupVerify: TwoFactorResultOutput;
  unlinkIdentity: Scalars['Boolean']['output'];
  updateAppConfig: AppConfigOutput;
  updateDiscoverySettings: DiscoverySettingsOutput;
  updateLocale: Me;
  updateLocation: Me;
  updateOnboarding: Me;
  updateProfile: MyProfile;
  verifyEmailOtp: AuthPayload;
  verifyTwoFactor: VerifyTwoFactorDataOutput;
};


export type MutationAcceptConsentArgs = {
  input: ConsentInput;
};


export type MutationAdmin_AssignRoleToUserArgs = {
  roleId: Scalars['String']['input'];
  userId: Scalars['String']['input'];
};


export type MutationAdmin_CreateRoleArgs = {
  input: Admin_CreateRoleInput;
};


export type MutationAdmin_DeleteRoleArgs = {
  id: Scalars['String']['input'];
};


export type MutationAdmin_RemoveRoleFromUserArgs = {
  roleId: Scalars['String']['input'];
  userId: Scalars['String']['input'];
};


export type MutationAdmin_SetDefaultRoleArgs = {
  id: Scalars['String']['input'];
};


export type MutationAdmin_SetRolePermissionsArgs = {
  input: Admin_SetRolePermissionsInput;
};


export type MutationAdmin_UpdateRoleArgs = {
  id: Scalars['String']['input'];
  input: Admin_UpdateRoleInput;
};


export type MutationAdmin_UpdateUserPrivilegesArgs = {
  input: Admin_UpdateUserPrivilegesInput;
};


export type MutationCloseSupportRequestArgs = {
  input: CloseSupportRequestInput;
};


export type MutationConfirmBirthdayArgs = {
  input: ConfirmBirthdayInput;
};


export type MutationConfirmEmailChangeArgs = {
  input: ConfirmEmailChangeInput;
};


export type MutationConfirmFileUploadArgs = {
  input: FileIdInput;
};


export type MutationConfirmPhotoUploadArgs = {
  input: ConfirmPhotoUploadInput;
};


export type MutationCreatePhotoUploadArgs = {
  input: CreatePhotoUploadInput;
};


export type MutationCreatePresignedUploadArgs = {
  input: CreatePresignedUploadInput;
};


export type MutationDeleteAccountArgs = {
  input?: InputMaybe<DeleteAccountInput>;
};


export type MutationDeleteFileArgs = {
  input: FileIdInput;
};


export type MutationDeletePhotoArgs = {
  input: PhotoIdInput;
};


export type MutationLinkAppleIdentityArgs = {
  input: LinkAppleIdentityInput;
};


export type MutationLinkGoogleIdentityArgs = {
  input: LinkGoogleIdentityInput;
};


export type MutationPublishLegalDocumentArgs = {
  input: PublishLegalDocumentInput;
};


export type MutationRefreshSessionArgs = {
  input: RefreshSessionInput;
};


export type MutationReorderPhotosArgs = {
  input: ReorderPhotosInput;
};


export type MutationRequestEmailChangeArgs = {
  input: RequestEmailChangeInput;
};


export type MutationRequestEmailOtpArgs = {
  input: RequestEmailOtpInput;
};


export type MutationResendTwoFactorEmailArgs = {
  input: ResendTwoFactorEmailInput;
};


export type MutationRestoreAccountArgs = {
  input: RestoreAccountInput;
};


export type MutationRevokeSessionArgs = {
  id: Scalars['String']['input'];
};


export type MutationSignInArgs = {
  input: SignInInput;
};


export type MutationSignInWithAppleArgs = {
  input: SignInWithAppleInput;
};


export type MutationSignInWithGoogleArgs = {
  input: SignInWithGoogleInput;
};


export type MutationSubmitSupportRequestArgs = {
  input: SubmitSupportRequestInput;
};


export type MutationSwipeArgs = {
  action: SwipeAction;
  targetId: Scalars['ID']['input'];
};


export type MutationTwoFactorDisableArgs = {
  input: TwoFactorDisableInput;
};


export type MutationTwoFactorSetupInitArgs = {
  method: TwoFactorMethod;
};


export type MutationTwoFactorSetupVerifyArgs = {
  input: TwoFactorSetupVerifyInput;
};


export type MutationUnlinkIdentityArgs = {
  input: IdentityIdInput;
};


export type MutationUpdateAppConfigArgs = {
  input: UpdateAppConfigInput;
};


export type MutationUpdateDiscoverySettingsArgs = {
  input: UpdateDiscoverySettingsInput;
};


export type MutationUpdateLocaleArgs = {
  input: UpdateLocaleInput;
};


export type MutationUpdateLocationArgs = {
  input: UpdateLocationInput;
};


export type MutationUpdateOnboardingArgs = {
  input: UpdateOnboardingInput;
};


export type MutationUpdateProfileArgs = {
  input: UpdateProfileInput;
};


export type MutationVerifyEmailOtpArgs = {
  input: VerifyEmailOtpInput;
};


export type MutationVerifyTwoFactorArgs = {
  input: VerifyTwoFactorInput;
};

export type MyAccessDataOutput = {
  __typename?: 'MyAccessDataOutput';
  data: MyAccessOutput;
};

export type MyAccessOutput = {
  __typename?: 'MyAccessOutput';
  permissions: Array<PermissionKey>;
  roles: Array<RoleName>;
};

export type MyProfile = {
  __typename?: 'MyProfile';
  bio?: Maybe<Scalars['String']['output']>;
  company?: Maybe<Scalars['String']['output']>;
  heightCm?: Maybe<Scalars['Int']['output']>;
  interests: Array<Scalars['String']['output']>;
  jobTitle?: Maybe<Scalars['String']['output']>;
  lookingFor?: Maybe<LookingFor>;
  paused: Scalars['Boolean']['output'];
  pausedAt?: Maybe<Scalars['DateTime']['output']>;
  school?: Maybe<Scalars['String']['output']>;
  showGender: Scalars['Boolean']['output'];
};

export type OnboardingStatus = {
  __typename?: 'OnboardingStatus';
  completed: Scalars['Boolean']['output'];
  nextStep: OnboardingStep;
};

/** Onboarding step, in order */
export type OnboardingStep =
  | 'BIRTHDAY'
  | 'DONE'
  | 'GENDER'
  | 'INTERESTED_IN'
  | 'LOCATION'
  | 'NAME'
  | 'PHOTOS';

export type PaginationInput = {
  limit?: Scalars['Int']['input'];
  page?: Scalars['Int']['input'];
};

export type Permission = {
  __typename?: 'Permission';
  _count: PermissionCount;
  action: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  key: Scalars['String']['output'];
  resource: Scalars['String']['output'];
  rolePermissions?: Maybe<Array<RolePermission>>;
  updatedAt: Scalars['DateTime']['output'];
};

export type PermissionCount = {
  __typename?: 'PermissionCount';
  rolePermissions: Scalars['Int']['output'];
};

/** Permission keys used by the policy guards */
export type PermissionKey =
  | 'ADMIN_WRITE'
  | 'APP_CONFIG_WRITE'
  | 'AUDIT_READ'
  | 'BAN_LIST_READ'
  | 'BAN_LIST_WRITE'
  | 'CONTENT_CLEAR'
  | 'EVIDENCE_READ'
  | 'FLAG_REVIEW'
  | 'PHOTO_REVIEW'
  | 'REPORT_READ'
  | 'REPORT_RESOLVE'
  | 'SUBSCRIPTION_READ'
  | 'SUPPORT_READ'
  | 'SUPPORT_REPLY'
  | 'USER_BAN'
  | 'USER_READ'
  | 'USER_READ_PRIVATE'
  | 'USER_RESTORE'
  | 'USER_SUSPEND'
  | 'USER_WARN';

export type PhotoDataOutput = {
  __typename?: 'PhotoDataOutput';
  data: PhotoOutput;
};

export type PhotoIdInput = {
  id: Scalars['ID']['input'];
};

export type PhotoListOutput = {
  __typename?: 'PhotoListOutput';
  data: Array<PhotoOutput>;
};

/** Moderation status of a profile photo */
export type PhotoModerationStatus =
  | 'APPROVED'
  | 'PENDING'
  | 'REJECTED';

export type PhotoOutput = {
  __typename?: 'PhotoOutput';
  contentType: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  height: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  moderationStatus: PhotoModerationStatus;
  position: Scalars['Int']['output'];
  rejectionReason?: Maybe<Scalars['String']['output']>;
  sizeBytes: Scalars['Int']['output'];
  updatedAt: Scalars['DateTime']['output'];
  url: Scalars['String']['output'];
  width: Scalars['Int']['output'];
};

export type PhotoUploadDataOutput = {
  __typename?: 'PhotoUploadDataOutput';
  data: PhotoUploadOutput;
};

export type PhotoUploadOutput = {
  __typename?: 'PhotoUploadOutput';
  expiresAt: Scalars['DateTime']['output'];
  uploadId: Scalars['ID']['output'];
  uploadUrl: Scalars['String']['output'];
};

export type PresignedUploadDataOutput = {
  __typename?: 'PresignedUploadDataOutput';
  data: PresignedUploadOutput;
};

export type PresignedUploadOutput = {
  __typename?: 'PresignedUploadOutput';
  expiresAt: Scalars['DateTime']['output'];
  expiresIn: Scalars['Int']['output'];
  file: FileOutput;
  uploadUrl: Scalars['String']['output'];
};

export type PublicProfile = {
  __typename?: 'PublicProfile';
  age?: Maybe<Scalars['Int']['output']>;
  bio?: Maybe<Scalars['String']['output']>;
  company?: Maybe<Scalars['String']['output']>;
  distanceKm?: Maybe<Scalars['Int']['output']>;
  firstName?: Maybe<Scalars['String']['output']>;
  gender?: Maybe<Gender>;
  heightCm?: Maybe<Scalars['Int']['output']>;
  interests: Array<Scalars['String']['output']>;
  jobTitle?: Maybe<Scalars['String']['output']>;
  lookingFor?: Maybe<LookingFor>;
  photos: Array<PhotoOutput>;
  school?: Maybe<Scalars['String']['output']>;
  userId: Scalars['ID']['output'];
};

export type PublishLegalDocumentInput = {
  content: Scalars['String']['input'];
  locale: LegalLocale;
  type: LegalDocumentType;
  version: Scalars['String']['input'];
};

export type Query = {
  __typename?: 'Query';
  adminAppConfig: AppConfigOutput;
  /** Get dashboard statistics */
  admin_getDashboardStats: Admin_GetDashboardStatsDataOutput;
  /** List the permission catalog */
  admin_getPermissions: Admin_PermissionsPaginatedOutput;
  /** Get a single role by id */
  admin_getRole: Admin_RoleDataOutput;
  /** List all roles */
  admin_getRoles: Admin_RolesPaginatedOutput;
  /** Get roles assigned to a user */
  admin_getUserRoles: Admin_RolesPaginatedOutput;
  /** List all users */
  admin_getUsers: Admin_GetUsersOutput;
  appStatus: AppStatusOutput;
  discoveryDeck: DiscoveryDeck;
  getFile: FileDataOutput;
  /** GraphQL health check */
  gqlHealth: Scalars['String']['output'];
  legalDocument?: Maybe<LegalDocumentOutput>;
  legalDocumentVersions: Array<LegalDocumentVersionOutput>;
  me: Me;
  /** Current user roles and permissions */
  myAccess: MyAccessDataOutput;
  myCardPreview: DeckCard;
  myDiscoverySettings: DiscoverySettingsOutput;
  myIdentities: Array<MemberIdentity>;
  myPhotos: PhotoListOutput;
  myProfile: MyProfile;
  mySessions: Array<MemberSession>;
  profile: PublicProfile;
  supportRequests: SupportRequestConnection;
  swipeLimits: SwipeLimits;
};


export type QueryAdmin_GetPermissionsArgs = {
  pagination?: InputMaybe<PaginationInput>;
};


export type QueryAdmin_GetRoleArgs = {
  id: Scalars['String']['input'];
};


export type QueryAdmin_GetRolesArgs = {
  pagination?: InputMaybe<PaginationInput>;
};


export type QueryAdmin_GetUserRolesArgs = {
  pagination?: InputMaybe<PaginationInput>;
  userId: Scalars['String']['input'];
};


export type QueryAdmin_GetUsersArgs = {
  pagination?: InputMaybe<PaginationInput>;
};


export type QueryAppStatusArgs = {
  platform: DevicePlatform;
  version: Scalars['String']['input'];
};


export type QueryDiscoveryDeckArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};


export type QueryGetFileArgs = {
  input: FileIdInput;
};


export type QueryLegalDocumentArgs = {
  locale?: LegalLocale;
  type: LegalDocumentType;
};


export type QueryProfileArgs = {
  userId: Scalars['ID']['input'];
};


export type QuerySupportRequestsArgs = {
  filter?: InputMaybe<SupportRequestsFilterInput>;
};

export type RefreshSessionInput = {
  deviceId: Scalars['String']['input'];
  refreshToken: Scalars['String']['input'];
};

export type ReorderPhotosInput = {
  photoIds: Array<Scalars['ID']['input']>;
};

export type RequestEmailChangeInput = {
  locale?: InputMaybe<Locale>;
  newEmail: Scalars['String']['input'];
};

export type RequestEmailOtpInput = {
  email: Scalars['String']['input'];
  locale?: Scalars['String']['input'];
};

export type ResendTwoFactorEmailInput = {
  preAuthToken: Scalars['String']['input'];
};

export type ResendTwoFactorEmailOutput = {
  __typename?: 'ResendTwoFactorEmailOutput';
  sent: Scalars['Boolean']['output'];
};

export type RestoreAccountInput = {
  device: DeviceInput;
  restoreToken: Scalars['String']['input'];
};

export type RewindResult = {
  __typename?: 'RewindResult';
  limits: SwipeLimits;
  swipe: SwipeOutput;
};

export type Role = {
  __typename?: 'Role';
  _count: RoleCount;
  createdAt: Scalars['DateTime']['output'];
  createdByUserId?: Maybe<Scalars['String']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  /**
   * Role granted by default when staff are invited. Exactly one role should
   * carry this — enforced in RoleService.setDefault (a transaction that clears
   * the rest), since Prisma cannot express a partial unique index.
   */
  isDefault: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  rolePermissions?: Maybe<Array<RolePermission>>;
  updatedAt: Scalars['DateTime']['output'];
  userRoles?: Maybe<Array<UserRole>>;
};

export type RoleCount = {
  __typename?: 'RoleCount';
  rolePermissions: Scalars['Int']['output'];
  userRoles: Scalars['Int']['output'];
};

/** Seeded staff roles */
export type RoleName =
  | 'ADMIN'
  | 'MODERATOR';

export type RolePermission = {
  __typename?: 'RolePermission';
  permission: Permission;
  permissionId: Scalars['String']['output'];
  role: Role;
  roleId: Scalars['String']['output'];
};

export type Session = {
  __typename?: 'Session';
  appVersion?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  deviceId: Scalars['String']['output'];
  deviceName?: Maybe<Scalars['String']['output']>;
  expiresAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  ip?: Maybe<Scalars['String']['output']>;
  lastUsedAt: Scalars['DateTime']['output'];
  platform: DevicePlatform;
  revokedAt?: Maybe<Scalars['DateTime']['output']>;
  user: User;
  userAgent?: Maybe<Scalars['String']['output']>;
  userId: Scalars['String']['output'];
};

export type SignInDataOutput = {
  __typename?: 'SignInDataOutput';
  data: SignInOutput;
};

export type SignInInput = {
  email: Scalars['String']['input'];
  password: Scalars['String']['input'];
};

export type SignInOutput = {
  __typename?: 'SignInOutput';
  accessToken?: Maybe<Scalars['String']['output']>;
  preAuthToken?: Maybe<Scalars['String']['output']>;
  twoFactorMethod?: Maybe<TwoFactorMethod>;
  twoFactorRequired: Scalars['Boolean']['output'];
  user?: Maybe<User>;
};

export type SignInWithAppleInput = {
  authorizationCode?: InputMaybe<Scalars['String']['input']>;
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
  fullName?: InputMaybe<AppleFullNameInput>;
  identityToken: Scalars['String']['input'];
  rawNonce: Scalars['String']['input'];
};

export type SignInWithGoogleInput = {
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
  idToken: Scalars['String']['input'];
};

export type SubmitSupportRequestInput = {
  appVersion?: InputMaybe<Scalars['String']['input']>;
  category: SupportCategory;
  email?: InputMaybe<Scalars['String']['input']>;
  locale?: InputMaybe<Scalars['String']['input']>;
  message: Scalars['String']['input'];
  platform?: InputMaybe<DevicePlatform>;
};

/** Topic of a support request */
export type SupportCategory =
  | 'ACCOUNT'
  | 'BILLING'
  | 'BUG'
  | 'FEEDBACK'
  | 'OTHER'
  | 'SAFETY';

export type SupportRequestConnection = {
  __typename?: 'SupportRequestConnection';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
  nodes: Array<SupportRequestOutput>;
  totalCount: Scalars['Int']['output'];
};

export type SupportRequestOutput = {
  __typename?: 'SupportRequestOutput';
  adminNote?: Maybe<Scalars['String']['output']>;
  appVersion?: Maybe<Scalars['String']['output']>;
  category: SupportCategory;
  closedAt?: Maybe<Scalars['DateTime']['output']>;
  createdAt: Scalars['DateTime']['output'];
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  locale?: Maybe<Scalars['String']['output']>;
  message: Scalars['String']['output'];
  platform?: Maybe<Scalars['String']['output']>;
  status: SupportRequestStatus;
  userId?: Maybe<Scalars['String']['output']>;
};

/** Support request status */
export type SupportRequestStatus =
  | 'CLOSED'
  | 'OPEN';

export type SupportRequestsFilterInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  category?: InputMaybe<SupportCategory>;
  first?: Scalars['Int']['input'];
  status?: InputMaybe<SupportRequestStatus>;
};

/** Like, pass or super like */
export type SwipeAction =
  | 'LIKE'
  | 'PASS'
  | 'SUPER_LIKE';

export type SwipeLimits = {
  __typename?: 'SwipeLimits';
  canRewind: Scalars['Boolean']['output'];
  likesRemaining?: Maybe<Scalars['Int']['output']>;
  likesResetAt?: Maybe<Scalars['DateTime']['output']>;
  superLikesRemaining?: Maybe<Scalars['Int']['output']>;
  superLikesResetAt: Scalars['DateTime']['output'];
};

export type SwipeMatch = {
  __typename?: 'SwipeMatch';
  createdAt: Scalars['DateTime']['output'];
  matchId: Scalars['ID']['output'];
};

export type SwipeOutput = {
  __typename?: 'SwipeOutput';
  action: SwipeAction;
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  targetId: Scalars['ID']['output'];
};

export type SwipeResult = {
  __typename?: 'SwipeResult';
  limits: SwipeLimits;
  match?: Maybe<SwipeMatch>;
  swipe: SwipeOutput;
};

export type TwoFactorChallenge = {
  __typename?: 'TwoFactorChallenge';
  attempts: Scalars['Int']['output'];
  codeHash: Scalars['String']['output'];
  consumedAt?: Maybe<Scalars['DateTime']['output']>;
  createdAt: Scalars['DateTime']['output'];
  expiresAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  method: TwoFactorMethod;
  user: User;
  userId: Scalars['String']['output'];
};

export type TwoFactorDisableInput = {
  code?: InputMaybe<Scalars['String']['input']>;
  password: Scalars['String']['input'];
};

/** Two-factor authentication method */
export type TwoFactorMethod =
  | 'EMAIL'
  | 'TOTP';

export type TwoFactorResultOutput = {
  __typename?: 'TwoFactorResultOutput';
  success: Scalars['Boolean']['output'];
};

export type TwoFactorSetupInitOutput = {
  __typename?: 'TwoFactorSetupInitOutput';
  challengeId?: Maybe<Scalars['String']['output']>;
  qrCodeDataUrl?: Maybe<Scalars['String']['output']>;
  secret?: Maybe<Scalars['String']['output']>;
};

export type TwoFactorSetupVerifyInput = {
  code: Scalars['String']['input'];
  method: TwoFactorMethod;
};

export type UpdateAppConfigInput = {
  latestVersionAndroid?: InputMaybe<Scalars['String']['input']>;
  latestVersionIos?: InputMaybe<Scalars['String']['input']>;
  maintenanceEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  maintenanceEndsAt?: InputMaybe<Scalars['DateTime']['input']>;
  maintenanceMessageEn?: InputMaybe<Scalars['String']['input']>;
  maintenanceMessageVi?: InputMaybe<Scalars['String']['input']>;
  minVersionAndroid?: InputMaybe<Scalars['String']['input']>;
  minVersionIos?: InputMaybe<Scalars['String']['input']>;
  storeUrlAndroid?: InputMaybe<Scalars['String']['input']>;
  storeUrlIos?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateDiscoverySettingsInput = {
  ageMax?: InputMaybe<Scalars['Int']['input']>;
  ageMin?: InputMaybe<Scalars['Int']['input']>;
  maxDistanceKm?: InputMaybe<Scalars['Int']['input']>;
  showGenders?: InputMaybe<Array<Gender>>;
  widenWhenEmpty?: InputMaybe<Scalars['Boolean']['input']>;
};

export type UpdateLocaleInput = {
  locale: Locale;
};

export type UpdateLocationInput = {
  lat: Scalars['Float']['input'];
  lng: Scalars['Float']['input'];
  timeZone?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateOnboardingInput = {
  firstName?: InputMaybe<Scalars['String']['input']>;
  gender?: InputMaybe<Gender>;
  interestedIn?: InputMaybe<Array<Gender>>;
};

export type UpdateProfileInput = {
  bio?: InputMaybe<Scalars['String']['input']>;
  company?: InputMaybe<Scalars['String']['input']>;
  heightCm?: InputMaybe<Scalars['Int']['input']>;
  interests?: InputMaybe<Array<Scalars['String']['input']>>;
  jobTitle?: InputMaybe<Scalars['String']['input']>;
  lookingFor?: InputMaybe<LookingFor>;
  school?: InputMaybe<Scalars['String']['input']>;
  showGender?: InputMaybe<Scalars['Boolean']['input']>;
};

export type User = {
  __typename?: 'User';
  _count: UserCount;
  adminAuditEvents?: Maybe<Array<AdminAuditEvent>>;
  /** Calendar date, stored at 00:00 UTC (P1.1). */
  birthday?: Maybe<Scalars['DateTime']['output']>;
  /** Set once by confirmBirthday; after that the birthday is immutable (P1.3). */
  birthdayConfirmedAt?: Maybe<Scalars['DateTime']['output']>;
  consents?: Maybe<Array<Consent>>;
  createdAt: Scalars['DateTime']['output'];
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  /** Optional free text from the delete-account screen. */
  deletionReason?: Maybe<Scalars['String']['output']>;
  email: Scalars['String']['output'];
  firstName?: Maybe<Scalars['String']['output']>;
  gender?: Maybe<Gender>;
  id: Scalars['ID']['output'];
  identities?: Maybe<Array<Identity>>;
  interestedIn?: Maybe<Array<Gender>>;
  isActive: Scalars['Boolean']['output'];
  /** Seeded demo member (`pnpm --filter api seed:demo`); never created by real sign-up. */
  isDemo: Scalars['Boolean']['output'];
  /** en | vi (SUMMARY decision 4). */
  locale: Scalars['String']['output'];
  locationUpdatedAt?: Maybe<Scalars['DateTime']['output']>;
  name?: Maybe<Scalars['String']['output']>;
  onboardingCompletedAt?: Maybe<Scalars['DateTime']['output']>;
  phone?: Maybe<Scalars['String']['output']>;
  privileges?: Maybe<Array<Scalars['Int']['output']>>;
  /** deletedAt + 30 days (ACC-61); the purge job runs then. */
  purgeAfter?: Maybe<Scalars['DateTime']['output']>;
  purgedAt?: Maybe<Scalars['DateTime']['output']>;
  sessions?: Maybe<Array<Session>>;
  status: MemberStatus;
  /** Status at deletion time, so a restore keeps a suspension or ban in force. */
  statusBeforeDeletion?: Maybe<Scalars['String']['output']>;
  suspendedUntil?: Maybe<Scalars['DateTime']['output']>;
  /** IANA zone from the device (PRO-12). */
  timeZone: Scalars['String']['output'];
  twoFactorChallenges?: Maybe<Array<TwoFactorChallenge>>;
  twoFactorEnabled: Scalars['Boolean']['output'];
  twoFactorEnabledAt?: Maybe<Scalars['DateTime']['output']>;
  twoFactorMethod?: Maybe<TwoFactorMethod>;
  updatedAt: Scalars['DateTime']['output'];
  userRoles?: Maybe<Array<UserRole>>;
};

export type UserCount = {
  __typename?: 'UserCount';
  adminAuditEvents: Scalars['Int']['output'];
  consents: Scalars['Int']['output'];
  identities: Scalars['Int']['output'];
  sessions: Scalars['Int']['output'];
  twoFactorChallenges: Scalars['Int']['output'];
  userRoles: Scalars['Int']['output'];
};

export type UserRole = {
  __typename?: 'UserRole';
  createdAt: Scalars['DateTime']['output'];
  role: Role;
  roleId: Scalars['String']['output'];
  user: User;
  userId: Scalars['String']['output'];
};

export type VerifyEmailOtpInput = {
  challengeId: Scalars['String']['input'];
  code: Scalars['String']['input'];
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
};

export type VerifyTwoFactorDataOutput = {
  __typename?: 'VerifyTwoFactorDataOutput';
  data: VerifyTwoFactorOutput;
};

export type VerifyTwoFactorInput = {
  code: Scalars['String']['input'];
  preAuthToken: Scalars['String']['input'];
};

export type VerifyTwoFactorOutput = {
  __typename?: 'VerifyTwoFactorOutput';
  accessToken: Scalars['String']['output'];
  user: User;
};

export type AuthPayloadFieldsFragment = { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email: string, name?: string | null, status: MemberStatus } };

export type RequestEmailOtpMutationVariables = Exact<{
  input: RequestEmailOtpInput;
}>;


export type RequestEmailOtpMutation = { __typename?: 'Mutation', requestEmailOtp: { __typename?: 'EmailOtpChallenge', challengeId: string, resendAvailableAt: string } };

export type VerifyEmailOtpMutationVariables = Exact<{
  input: VerifyEmailOtpInput;
}>;


export type VerifyEmailOtpMutation = { __typename?: 'Mutation', verifyEmailOtp: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email: string, name?: string | null, status: MemberStatus } } };

export type SignInWithGoogleMutationVariables = Exact<{
  input: SignInWithGoogleInput;
}>;


export type SignInWithGoogleMutation = { __typename?: 'Mutation', signInWithGoogle: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email: string, name?: string | null, status: MemberStatus } } };

export type SignInWithAppleMutationVariables = Exact<{
  input: SignInWithAppleInput;
}>;


export type SignInWithAppleMutation = { __typename?: 'Mutation', signInWithApple: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email: string, name?: string | null, status: MemberStatus } } };

export type AcceptConsentMutationVariables = Exact<{
  input: ConsentInput;
}>;


export type AcceptConsentMutation = { __typename?: 'Mutation', acceptConsent: boolean };

export type LegalDocumentVersionsQueryVariables = Exact<{ [key: string]: never; }>;


export type LegalDocumentVersionsQuery = { __typename?: 'Query', legalDocumentVersions: Array<{ __typename?: 'LegalDocumentVersionOutput', type: LegalDocumentType, version?: string | null }> };

export type RestoreAccountMutationVariables = Exact<{
  input: RestoreAccountInput;
}>;


export type RestoreAccountMutation = { __typename?: 'Mutation', restoreAccount: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email: string, name?: string | null, status: MemberStatus } } };

export type DeckCardFieldsFragment = { __typename?: 'DeckCard', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, superLikedYou: boolean, photos: Array<{ __typename?: 'PhotoOutput', id: string, url: string }> };

export type SwipeLimitsFieldsFragment = { __typename?: 'SwipeLimits', likesRemaining?: number | null, likesResetAt?: string | null, superLikesRemaining?: number | null, superLikesResetAt: string, canRewind: boolean };

export type DiscoveryDeckQueryVariables = Exact<{
  first: Scalars['Int']['input'];
  after?: InputMaybe<Scalars['String']['input']>;
}>;


export type DiscoveryDeckQuery = { __typename?: 'Query', discoveryDeck: { __typename?: 'DiscoveryDeck', nextCursor?: string | null, exhausted: boolean, paused: boolean, cards: Array<{ __typename?: 'DeckCard', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, superLikedYou: boolean, photos: Array<{ __typename?: 'PhotoOutput', id: string, url: string }> }>, widened?: { __typename?: 'DeckWidened', distance: boolean, age: boolean } | null } };

export type SwipeLimitsQueryVariables = Exact<{ [key: string]: never; }>;


export type SwipeLimitsQuery = { __typename?: 'Query', swipeLimits: { __typename?: 'SwipeLimits', likesRemaining?: number | null, likesResetAt?: string | null, superLikesRemaining?: number | null, superLikesResetAt: string, canRewind: boolean } };

export type SwipeMutationVariables = Exact<{
  targetId: Scalars['ID']['input'];
  action: SwipeAction;
}>;


export type SwipeMutation = { __typename?: 'Mutation', swipe: { __typename?: 'SwipeResult', swipe: { __typename?: 'SwipeOutput', id: string, targetId: string, action: SwipeAction }, match?: { __typename?: 'SwipeMatch', matchId: string, createdAt: string } | null, limits: { __typename?: 'SwipeLimits', likesRemaining?: number | null, likesResetAt?: string | null, superLikesRemaining?: number | null, superLikesResetAt: string, canRewind: boolean } } };

export type RewindMutationVariables = Exact<{ [key: string]: never; }>;


export type RewindMutation = { __typename?: 'Mutation', rewind: { __typename?: 'RewindResult', swipe: { __typename?: 'SwipeOutput', id: string, targetId: string, action: SwipeAction }, limits: { __typename?: 'SwipeLimits', likesRemaining?: number | null, likesResetAt?: string | null, superLikesRemaining?: number | null, superLikesResetAt: string, canRewind: boolean } } };

export type OnboardingMeFieldsFragment = { __typename?: 'Me', id: string, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } };

export type OnboardingMeQueryVariables = Exact<{ [key: string]: never; }>;


export type OnboardingMeQuery = { __typename?: 'Query', me: { __typename?: 'Me', id: string, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } };

export type UpdateOnboardingMutationVariables = Exact<{
  input: UpdateOnboardingInput;
}>;


export type UpdateOnboardingMutation = { __typename?: 'Mutation', updateOnboarding: { __typename?: 'Me', id: string, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } };

export type ConfirmBirthdayMutationVariables = Exact<{
  input: ConfirmBirthdayInput;
}>;


export type ConfirmBirthdayMutation = { __typename?: 'Mutation', confirmBirthday: { __typename?: 'Me', id: string, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } };

export type UpdateLocationMutationVariables = Exact<{
  input: UpdateLocationInput;
}>;


export type UpdateLocationMutation = { __typename?: 'Mutation', updateLocation: { __typename?: 'Me', id: string, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } };

export type CompleteOnboardingMutationVariables = Exact<{ [key: string]: never; }>;


export type CompleteOnboardingMutation = { __typename?: 'Mutation', completeOnboarding: { __typename?: 'Me', id: string, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } };

export type PhotoFieldsFragment = { __typename?: 'PhotoOutput', id: string, url: string, position: number, width: number, height: number, moderationStatus: PhotoModerationStatus };

export type MyPhotosQueryVariables = Exact<{ [key: string]: never; }>;


export type MyPhotosQuery = { __typename?: 'Query', myPhotos: { __typename?: 'PhotoListOutput', data: Array<{ __typename?: 'PhotoOutput', id: string, url: string, position: number, width: number, height: number, moderationStatus: PhotoModerationStatus }> } };

export type CreatePhotoUploadMutationVariables = Exact<{
  input: CreatePhotoUploadInput;
}>;


export type CreatePhotoUploadMutation = { __typename?: 'Mutation', createPhotoUpload: { __typename?: 'PhotoUploadDataOutput', data: { __typename?: 'PhotoUploadOutput', uploadId: string, uploadUrl: string } } };

export type ConfirmPhotoUploadMutationVariables = Exact<{
  input: ConfirmPhotoUploadInput;
}>;


export type ConfirmPhotoUploadMutation = { __typename?: 'Mutation', confirmPhotoUpload: { __typename?: 'PhotoDataOutput', data: { __typename?: 'PhotoOutput', id: string, url: string, position: number, width: number, height: number, moderationStatus: PhotoModerationStatus } } };

export type DeletePhotoMutationVariables = Exact<{
  input: PhotoIdInput;
}>;


export type DeletePhotoMutation = { __typename?: 'Mutation', deletePhoto: boolean };

export type ReorderPhotosMutationVariables = Exact<{
  input: ReorderPhotosInput;
}>;


export type ReorderPhotosMutation = { __typename?: 'Mutation', reorderPhotos: { __typename?: 'PhotoListOutput', data: Array<{ __typename?: 'PhotoOutput', id: string, url: string, position: number, width: number, height: number, moderationStatus: PhotoModerationStatus }> } };

export type ProfileMeFieldsFragment = { __typename?: 'Me', id: string, status: MemberStatus, firstName?: string | null, birthday?: string | null, gender?: Gender | null, interestedIn: Array<Gender> };

export type MyProfileFieldsFragment = { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, showGender: boolean, paused: boolean, pausedAt?: string | null };

export type DiscoverySettingsFieldsFragment = { __typename?: 'DiscoverySettingsOutput', maxDistanceKm: number, ageMin: number, ageMax: number, showGenders: Array<Gender>, widenWhenEmpty: boolean };

export type MyProfileQueryVariables = Exact<{ [key: string]: never; }>;


export type MyProfileQuery = { __typename?: 'Query', me: { __typename?: 'Me', id: string, status: MemberStatus, firstName?: string | null, birthday?: string | null, gender?: Gender | null, interestedIn: Array<Gender> }, myProfile: { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, showGender: boolean, paused: boolean, pausedAt?: string | null } };

export type UpdateProfileMutationVariables = Exact<{
  input: UpdateProfileInput;
}>;


export type UpdateProfileMutation = { __typename?: 'Mutation', updateProfile: { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, showGender: boolean, paused: boolean, pausedAt?: string | null } };

export type PauseProfileMutationVariables = Exact<{ [key: string]: never; }>;


export type PauseProfileMutation = { __typename?: 'Mutation', pauseProfile: { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, showGender: boolean, paused: boolean, pausedAt?: string | null } };

export type ResumeProfileMutationVariables = Exact<{ [key: string]: never; }>;


export type ResumeProfileMutation = { __typename?: 'Mutation', resumeProfile: { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, showGender: boolean, paused: boolean, pausedAt?: string | null } };

export type MyDiscoverySettingsQueryVariables = Exact<{ [key: string]: never; }>;


export type MyDiscoverySettingsQuery = { __typename?: 'Query', myDiscoverySettings: { __typename?: 'DiscoverySettingsOutput', maxDistanceKm: number, ageMin: number, ageMax: number, showGenders: Array<Gender>, widenWhenEmpty: boolean } };

export type UpdateDiscoverySettingsMutationVariables = Exact<{
  input: UpdateDiscoverySettingsInput;
}>;


export type UpdateDiscoverySettingsMutation = { __typename?: 'Mutation', updateDiscoverySettings: { __typename?: 'DiscoverySettingsOutput', maxDistanceKm: number, ageMin: number, ageMax: number, showGenders: Array<Gender>, widenWhenEmpty: boolean } };

export type MyCardPreviewQueryVariables = Exact<{ [key: string]: never; }>;


export type MyCardPreviewQuery = { __typename?: 'Query', myCardPreview: { __typename?: 'DeckCard', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, photos: Array<{ __typename?: 'PhotoOutput', id: string, url: string }> } };

export type SignOutMutationVariables = Exact<{ [key: string]: never; }>;


export type SignOutMutation = { __typename?: 'Mutation', signOut: boolean };

export type SettingsMeQueryVariables = Exact<{ [key: string]: never; }>;


export type SettingsMeQuery = { __typename?: 'Query', me: { __typename?: 'Me', id: string, email: string, locale: Locale }, myIdentities: Array<{ __typename?: 'MemberIdentity', id: string, provider: AuthProvider, email?: string | null, createdAt: string }> };

export type UpdateLocaleMutationVariables = Exact<{
  input: UpdateLocaleInput;
}>;


export type UpdateLocaleMutation = { __typename?: 'Mutation', updateLocale: { __typename?: 'Me', id: string, locale: Locale } };

export type RequestEmailChangeMutationVariables = Exact<{
  input: RequestEmailChangeInput;
}>;


export type RequestEmailChangeMutation = { __typename?: 'Mutation', requestEmailChange: { __typename?: 'EmailChangeRequest', expiresAt: string, resendAvailableAt: string } };

export type ConfirmEmailChangeMutationVariables = Exact<{
  input: ConfirmEmailChangeInput;
}>;


export type ConfirmEmailChangeMutation = { __typename?: 'Mutation', confirmEmailChange: string };

export type LinkGoogleIdentityMutationVariables = Exact<{
  input: LinkGoogleIdentityInput;
}>;


export type LinkGoogleIdentityMutation = { __typename?: 'Mutation', linkGoogleIdentity: { __typename?: 'MemberIdentity', id: string, provider: AuthProvider, email?: string | null, createdAt: string } };

export type LinkAppleIdentityMutationVariables = Exact<{
  input: LinkAppleIdentityInput;
}>;


export type LinkAppleIdentityMutation = { __typename?: 'Mutation', linkAppleIdentity: { __typename?: 'MemberIdentity', id: string, provider: AuthProvider, email?: string | null, createdAt: string } };

export type UnlinkIdentityMutationVariables = Exact<{
  input: IdentityIdInput;
}>;


export type UnlinkIdentityMutation = { __typename?: 'Mutation', unlinkIdentity: boolean };

export type SignOutEverywhereMutationVariables = Exact<{ [key: string]: never; }>;


export type SignOutEverywhereMutation = { __typename?: 'Mutation', signOutEverywhere: boolean };

export type DeleteAccountMutationVariables = Exact<{
  input?: InputMaybe<DeleteAccountInput>;
}>;


export type DeleteAccountMutation = { __typename?: 'Mutation', deleteAccount: { __typename?: 'AccountDeletion', deletedAt: string, purgeAt: string } };

export const AuthPayloadFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<AuthPayloadFieldsFragment, unknown>;
export const DeckCardFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DeckCardFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DeckCard"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"superLikedYou"}}]}}]} as unknown as DocumentNode<DeckCardFieldsFragment, unknown>;
export const SwipeLimitsFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SwipeLimitsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeLimits"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"likesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"likesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"canRewind"}}]}}]} as unknown as DocumentNode<SwipeLimitsFieldsFragment, unknown>;
export const OnboardingMeFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OnboardingMeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<OnboardingMeFieldsFragment, unknown>;
export const PhotoFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PhotoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PhotoOutput"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}}]}}]} as unknown as DocumentNode<PhotoFieldsFragment, unknown>;
export const ProfileMeFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ProfileMeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}}]}}]} as unknown as DocumentNode<ProfileMeFieldsFragment, unknown>;
export const MyProfileFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<MyProfileFieldsFragment, unknown>;
export const DiscoverySettingsFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DiscoverySettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DiscoverySettingsOutput"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"maxDistanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"ageMin"}},{"kind":"Field","name":{"kind":"Name","value":"ageMax"}},{"kind":"Field","name":{"kind":"Name","value":"showGenders"}},{"kind":"Field","name":{"kind":"Name","value":"widenWhenEmpty"}}]}}]} as unknown as DocumentNode<DiscoverySettingsFieldsFragment, unknown>;
export const RequestEmailOtpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RequestEmailOtp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RequestEmailOtpInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"requestEmailOtp"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"challengeId"}},{"kind":"Field","name":{"kind":"Name","value":"resendAvailableAt"}}]}}]}}]} as unknown as DocumentNode<RequestEmailOtpMutation, RequestEmailOtpMutationVariables>;
export const VerifyEmailOtpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"VerifyEmailOtp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"VerifyEmailOtpInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verifyEmailOtp"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<VerifyEmailOtpMutation, VerifyEmailOtpMutationVariables>;
export const SignInWithGoogleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignInWithGoogle"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SignInWithGoogleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signInWithGoogle"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<SignInWithGoogleMutation, SignInWithGoogleMutationVariables>;
export const SignInWithAppleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignInWithApple"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SignInWithAppleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signInWithApple"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<SignInWithAppleMutation, SignInWithAppleMutationVariables>;
export const AcceptConsentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AcceptConsent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConsentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"acceptConsent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}]}]}}]} as unknown as DocumentNode<AcceptConsentMutation, AcceptConsentMutationVariables>;
export const LegalDocumentVersionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LegalDocumentVersions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"legalDocumentVersions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"version"}}]}}]}}]} as unknown as DocumentNode<LegalDocumentVersionsQuery, LegalDocumentVersionsQueryVariables>;
export const RestoreAccountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreAccount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RestoreAccountInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreAccount"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<RestoreAccountMutation, RestoreAccountMutationVariables>;
export const DiscoveryDeckDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DiscoveryDeck"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"discoveryDeck"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"cards"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DeckCardFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"nextCursor"}},{"kind":"Field","name":{"kind":"Name","value":"exhausted"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"widened"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"distance"}},{"kind":"Field","name":{"kind":"Name","value":"age"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DeckCardFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DeckCard"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"superLikedYou"}}]}}]} as unknown as DocumentNode<DiscoveryDeckQuery, DiscoveryDeckQueryVariables>;
export const SwipeLimitsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SwipeLimits"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"swipeLimits"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SwipeLimitsFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SwipeLimitsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeLimits"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"likesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"likesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"canRewind"}}]}}]} as unknown as DocumentNode<SwipeLimitsQuery, SwipeLimitsQueryVariables>;
export const SwipeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"Swipe"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"action"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeAction"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"swipe"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"targetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetId"}}},{"kind":"Argument","name":{"kind":"Name","value":"action"},"value":{"kind":"Variable","name":{"kind":"Name","value":"action"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"swipe"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}}]}},{"kind":"Field","name":{"kind":"Name","value":"match"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"matchId"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"limits"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SwipeLimitsFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SwipeLimitsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeLimits"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"likesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"likesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"canRewind"}}]}}]} as unknown as DocumentNode<SwipeMutation, SwipeMutationVariables>;
export const RewindDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"Rewind"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rewind"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"swipe"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}}]}},{"kind":"Field","name":{"kind":"Name","value":"limits"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SwipeLimitsFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SwipeLimitsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeLimits"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"likesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"likesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"canRewind"}}]}}]} as unknown as DocumentNode<RewindMutation, RewindMutationVariables>;
export const OnboardingMeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"OnboardingMe"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OnboardingMeFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OnboardingMeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<OnboardingMeQuery, OnboardingMeQueryVariables>;
export const UpdateOnboardingDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateOnboarding"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateOnboardingInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateOnboarding"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OnboardingMeFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OnboardingMeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<UpdateOnboardingMutation, UpdateOnboardingMutationVariables>;
export const ConfirmBirthdayDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmBirthday"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmBirthdayInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmBirthday"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OnboardingMeFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OnboardingMeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<ConfirmBirthdayMutation, ConfirmBirthdayMutationVariables>;
export const UpdateLocationDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateLocation"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateLocationInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateLocation"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OnboardingMeFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OnboardingMeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<UpdateLocationMutation, UpdateLocationMutationVariables>;
export const CompleteOnboardingDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CompleteOnboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completeOnboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OnboardingMeFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OnboardingMeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<CompleteOnboardingMutation, CompleteOnboardingMutationVariables>;
export const MyPhotosDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyPhotos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myPhotos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PhotoFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PhotoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PhotoOutput"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}}]}}]} as unknown as DocumentNode<MyPhotosQuery, MyPhotosQueryVariables>;
export const CreatePhotoUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreatePhotoUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreatePhotoUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createPhotoUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uploadId"}},{"kind":"Field","name":{"kind":"Name","value":"uploadUrl"}}]}}]}}]}}]} as unknown as DocumentNode<CreatePhotoUploadMutation, CreatePhotoUploadMutationVariables>;
export const ConfirmPhotoUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmPhotoUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmPhotoUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmPhotoUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PhotoFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PhotoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PhotoOutput"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}}]}}]} as unknown as DocumentNode<ConfirmPhotoUploadMutation, ConfirmPhotoUploadMutationVariables>;
export const DeletePhotoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeletePhoto"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"PhotoIdInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletePhoto"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}]}]}}]} as unknown as DocumentNode<DeletePhotoMutation, DeletePhotoMutationVariables>;
export const ReorderPhotosDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderPhotos"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ReorderPhotosInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderPhotos"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PhotoFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PhotoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PhotoOutput"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}}]}}]} as unknown as DocumentNode<ReorderPhotosMutation, ReorderPhotosMutationVariables>;
export const MyProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ProfileMeFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"myProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyProfileFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ProfileMeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<MyProfileQuery, MyProfileQueryVariables>;
export const UpdateProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateProfile"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateProfileInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateProfile"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyProfileFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<UpdateProfileMutation, UpdateProfileMutationVariables>;
export const PauseProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"PauseProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"pauseProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyProfileFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<PauseProfileMutation, PauseProfileMutationVariables>;
export const ResumeProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ResumeProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resumeProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyProfileFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<ResumeProfileMutation, ResumeProfileMutationVariables>;
export const MyDiscoverySettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyDiscoverySettings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myDiscoverySettings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DiscoverySettingsFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DiscoverySettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DiscoverySettingsOutput"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"maxDistanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"ageMin"}},{"kind":"Field","name":{"kind":"Name","value":"ageMax"}},{"kind":"Field","name":{"kind":"Name","value":"showGenders"}},{"kind":"Field","name":{"kind":"Name","value":"widenWhenEmpty"}}]}}]} as unknown as DocumentNode<MyDiscoverySettingsQuery, MyDiscoverySettingsQueryVariables>;
export const UpdateDiscoverySettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateDiscoverySettings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateDiscoverySettingsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDiscoverySettings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DiscoverySettingsFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DiscoverySettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DiscoverySettingsOutput"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"maxDistanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"ageMin"}},{"kind":"Field","name":{"kind":"Name","value":"ageMax"}},{"kind":"Field","name":{"kind":"Name","value":"showGenders"}},{"kind":"Field","name":{"kind":"Name","value":"widenWhenEmpty"}}]}}]} as unknown as DocumentNode<UpdateDiscoverySettingsMutation, UpdateDiscoverySettingsMutationVariables>;
export const MyCardPreviewDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyCardPreview"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myCardPreview"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}}]}}]}}]} as unknown as DocumentNode<MyCardPreviewQuery, MyCardPreviewQueryVariables>;
export const SignOutDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignOut"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signOut"}}]}}]} as unknown as DocumentNode<SignOutMutation, SignOutMutationVariables>;
export const SettingsMeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SettingsMe"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}}]}},{"kind":"Field","name":{"kind":"Name","value":"myIdentities"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]} as unknown as DocumentNode<SettingsMeQuery, SettingsMeQueryVariables>;
export const UpdateLocaleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateLocale"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateLocaleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateLocale"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}}]}}]}}]} as unknown as DocumentNode<UpdateLocaleMutation, UpdateLocaleMutationVariables>;
export const RequestEmailChangeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RequestEmailChange"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RequestEmailChangeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"requestEmailChange"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"resendAvailableAt"}}]}}]}}]} as unknown as DocumentNode<RequestEmailChangeMutation, RequestEmailChangeMutationVariables>;
export const ConfirmEmailChangeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmEmailChange"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmEmailChangeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmEmailChange"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}]}]}}]} as unknown as DocumentNode<ConfirmEmailChangeMutation, ConfirmEmailChangeMutationVariables>;
export const LinkGoogleIdentityDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"LinkGoogleIdentity"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"LinkGoogleIdentityInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"linkGoogleIdentity"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]} as unknown as DocumentNode<LinkGoogleIdentityMutation, LinkGoogleIdentityMutationVariables>;
export const LinkAppleIdentityDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"LinkAppleIdentity"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"LinkAppleIdentityInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"linkAppleIdentity"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]} as unknown as DocumentNode<LinkAppleIdentityMutation, LinkAppleIdentityMutationVariables>;
export const UnlinkIdentityDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UnlinkIdentity"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityIdInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"unlinkIdentity"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}]}]}}]} as unknown as DocumentNode<UnlinkIdentityMutation, UnlinkIdentityMutationVariables>;
export const SignOutEverywhereDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignOutEverywhere"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signOutEverywhere"}}]}}]} as unknown as DocumentNode<SignOutEverywhereMutation, SignOutEverywhereMutationVariables>;
export const DeleteAccountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteAccount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DeleteAccountInput"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteAccount"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}},{"kind":"Field","name":{"kind":"Name","value":"purgeAt"}}]}}]}}]} as unknown as DocumentNode<DeleteAccountMutation, DeleteAccountMutationVariables>;