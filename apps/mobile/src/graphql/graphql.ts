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
  | 'PHOTO_APPROVE'
  | 'PHOTO_REJECT'
  | 'REPORT_RESOLVE'
  | 'ROLE_CREATE'
  | 'ROLE_DELETE'
  | 'ROLE_UPDATE'
  | 'USER_BAN'
  | 'USER_HIDE'
  | 'USER_PRIVILEGES_SET'
  | 'USER_RESTORE'
  | 'USER_ROLES_SET';

/** Entity type recorded by the admin audit log */
export type AdminAuditEntity =
  | 'APP_CONFIG'
  | 'PHOTO'
  | 'REPORT'
  | 'ROLE'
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

export type CreatePresignedUploadInput = {
  contentType: Scalars['String']['input'];
  expiresIn?: InputMaybe<Scalars['Int']['input']>;
  featureType: FileFeatureType;
  fileSize: Scalars['Int']['input'];
  filename: Scalars['String']['input'];
  folder?: InputMaybe<Scalars['String']['input']>;
  isPublic?: Scalars['Boolean']['input'];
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

export type MetaOutput = {
  __typename?: 'MetaOutput';
  limit: Scalars['Int']['output'];
  page: Scalars['Int']['output'];
  total: Scalars['Int']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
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
  confirmFileUpload: FileDataOutput;
  createPresignedUpload: PresignedUploadDataOutput;
  deleteFile: Scalars['Boolean']['output'];
  resendTwoFactorEmail: ResendTwoFactorEmailOutput;
  signIn: SignInDataOutput;
  twoFactorDisable: TwoFactorResultOutput;
  twoFactorSetupInit: TwoFactorSetupInitOutput;
  twoFactorSetupVerify: TwoFactorResultOutput;
  verifyTwoFactor: VerifyTwoFactorDataOutput;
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


export type MutationConfirmFileUploadArgs = {
  input: FileIdInput;
};


export type MutationCreatePresignedUploadArgs = {
  input: CreatePresignedUploadInput;
};


export type MutationDeleteFileArgs = {
  input: FileIdInput;
};


export type MutationResendTwoFactorEmailArgs = {
  input: ResendTwoFactorEmailInput;
};


export type MutationSignInArgs = {
  input: SignInInput;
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

export type Query = {
  __typename?: 'Query';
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
  getFile: FileDataOutput;
  /** GraphQL health check */
  gqlHealth: Scalars['String']['output'];
  me: User;
  /** Current user roles and permissions */
  myAccess: MyAccessDataOutput;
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


export type QueryGetFileArgs = {
  input: FileIdInput;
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

export type User = {
  __typename?: 'User';
  _count: UserCount;
  adminAuditEvents?: Maybe<Array<AdminAuditEvent>>;
  createdAt: Scalars['DateTime']['output'];
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  email: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  isActive: Scalars['Boolean']['output'];
  name?: Maybe<Scalars['String']['output']>;
  phone?: Maybe<Scalars['String']['output']>;
  privileges?: Maybe<Array<Scalars['Int']['output']>>;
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

export type MeQueryVariables = Exact<{ [key: string]: never; }>;


export type MeQuery = { __typename?: 'Query', me: { __typename?: 'User', id: string, email: string } };


export const MeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}}]}}]}}]} as unknown as DocumentNode<MeQuery, MeQueryVariables>;