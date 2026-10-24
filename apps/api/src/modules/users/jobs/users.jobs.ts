/**
 * ENG-102, ENG-476: the `users` queue (account lifecycle: the delayed purge 30 days after
 * deletion, ACC-61), its jobs and payloads; worker `./users.processor.ts`.
 */
export const USERS_QUEUE = 'users';

export const USERS_JOBS = {
  purgeAccount: 'users.purge-account',
  revokeAppleGrant: 'users.revoke-apple-grant',
  buildDataExport: 'users.build-data-export',
} as const;

export interface PurgeAccountJob {
  userId: string;
}

/** ACC-63: what Apple needs to revoke a grant. The token stays encrypted in Redis. */
export interface RevokeAppleGrantJob {
  refreshTokenEnc: string;
  clientId: string;
}

export interface BuildDataExportJob {
  exportId: string;
}

export type UsersJob = PurgeAccountJob | RevokeAppleGrantJob | BuildDataExportJob;
