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
  /** Absolute instant. Input requires Z or an explicit offset; output is ISO 8601 UTC. */
  DateTime: { input: string; output: string; }
  /** The `JSON` scalar type represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
  JSON: { input: any; output: any; }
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

export type GetDashboardStatsOutput = {
  __typename?: 'GetDashboardStatsOutput';
  activeUsers: Scalars['Int']['output'];
  totalRoles: Scalars['Int']['output'];
  totalUsers: Scalars['Int']['output'];
};

export type Identity = {
  __typename?: 'Identity';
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

export type MaintenanceOutput = {
  __typename?: 'MaintenanceOutput';
  enabled: Scalars['Boolean']['output'];
  endsAt?: Maybe<Scalars['DateTime']['output']>;
  messageEn?: Maybe<Scalars['String']['output']>;
  messageVi?: Maybe<Scalars['String']['output']>;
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
  confirmFileUpload: FileDataOutput;
  confirmPhotoUpload: PhotoDataOutput;
  createPhotoUpload: PhotoUploadDataOutput;
  createPresignedUpload: PresignedUploadDataOutput;
  deleteFile: Scalars['Boolean']['output'];
  deletePhoto: Scalars['Boolean']['output'];
  publishLegalDocument: LegalDocumentOutput;
  refreshSession: AuthPayload;
  reorderPhotos: PhotoListOutput;
  requestEmailOtp: EmailOtpChallenge;
  resendTwoFactorEmail: ResendTwoFactorEmailOutput;
  revokeSession: Scalars['Boolean']['output'];
  signIn: SignInDataOutput;
  signInWithApple: AuthPayload;
  signInWithGoogle: AuthPayload;
  signOut: Scalars['Boolean']['output'];
  signOutEverywhere: Scalars['Boolean']['output'];
  submitSupportRequest: SupportRequestOutput;
  twoFactorDisable: TwoFactorResultOutput;
  twoFactorSetupInit: TwoFactorSetupInitOutput;
  twoFactorSetupVerify: TwoFactorResultOutput;
  updateAppConfig: AppConfigOutput;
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


export type MutationDeleteFileArgs = {
  input: FileIdInput;
};


export type MutationDeletePhotoArgs = {
  input: PhotoIdInput;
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


export type MutationRequestEmailOtpArgs = {
  input: RequestEmailOtpInput;
};


export type MutationResendTwoFactorEmailArgs = {
  input: ResendTwoFactorEmailInput;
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


export type MutationTwoFactorDisableArgs = {
  input: TwoFactorDisableInput;
};


export type MutationTwoFactorSetupInitArgs = {
  method: TwoFactorMethod;
};


export type MutationTwoFactorSetupVerifyArgs = {
  input: TwoFactorSetupVerifyInput;
};


export type MutationUpdateAppConfigArgs = {
  input: UpdateAppConfigInput;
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
  getFile: FileDataOutput;
  /** GraphQL health check */
  gqlHealth: Scalars['String']['output'];
  legalDocument?: Maybe<LegalDocumentOutput>;
  legalDocumentVersions: Array<LegalDocumentVersionOutput>;
  me: User;
  /** Current user roles and permissions */
  myAccess: MyAccessDataOutput;
  myPhotos: PhotoListOutput;
  mySessions: Array<MemberSession>;
  supportRequests: SupportRequestConnection;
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


export type QueryGetFileArgs = {
  input: FileIdInput;
};


export type QueryLegalDocumentArgs = {
  locale?: LegalLocale;
  type: LegalDocumentType;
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
  first?: Scalars['Int']['input'];
  status?: InputMaybe<SupportRequestStatus>;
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

export type User = {
  __typename?: 'User';
  _count: UserCount;
  adminAuditEvents?: Maybe<Array<AdminAuditEvent>>;
  consents?: Maybe<Array<Consent>>;
  createdAt: Scalars['DateTime']['output'];
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  email: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  identities?: Maybe<Array<Identity>>;
  isActive: Scalars['Boolean']['output'];
  name?: Maybe<Scalars['String']['output']>;
  phone?: Maybe<Scalars['String']['output']>;
  privileges?: Maybe<Array<Scalars['Int']['output']>>;
  sessions?: Maybe<Array<Session>>;
  status: MemberStatus;
  suspendedUntil?: Maybe<Scalars['DateTime']['output']>;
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

export type SignOutMutationVariables = Exact<{ [key: string]: never; }>;


export type SignOutMutation = { __typename?: 'Mutation', signOut: boolean };

export const AuthPayloadFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<AuthPayloadFieldsFragment, unknown>;
export const RequestEmailOtpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RequestEmailOtp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RequestEmailOtpInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"requestEmailOtp"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"challengeId"}},{"kind":"Field","name":{"kind":"Name","value":"resendAvailableAt"}}]}}]}}]} as unknown as DocumentNode<RequestEmailOtpMutation, RequestEmailOtpMutationVariables>;
export const VerifyEmailOtpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"VerifyEmailOtp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"VerifyEmailOtpInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verifyEmailOtp"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<VerifyEmailOtpMutation, VerifyEmailOtpMutationVariables>;
export const SignInWithGoogleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignInWithGoogle"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SignInWithGoogleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signInWithGoogle"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<SignInWithGoogleMutation, SignInWithGoogleMutationVariables>;
export const SignInWithAppleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignInWithApple"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SignInWithAppleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signInWithApple"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<SignInWithAppleMutation, SignInWithAppleMutationVariables>;
export const AcceptConsentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AcceptConsent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConsentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"acceptConsent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}]}]}}]} as unknown as DocumentNode<AcceptConsentMutation, AcceptConsentMutationVariables>;
export const LegalDocumentVersionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LegalDocumentVersions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"legalDocumentVersions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"version"}}]}}]}}]} as unknown as DocumentNode<LegalDocumentVersionsQuery, LegalDocumentVersionsQueryVariables>;
export const SignOutDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignOut"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signOut"}}]}}]} as unknown as DocumentNode<SignOutMutation, SignOutMutationVariables>;