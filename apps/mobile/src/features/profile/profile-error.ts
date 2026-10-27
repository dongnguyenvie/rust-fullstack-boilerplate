import { type ApiError, type Result } from '@/core/graphql';

/** API error with the `field` the profile rules report (PRO-38a, PRO-74). */
export type ProfileError = ApiError & { field?: string; rule?: string };

export type ProfileResult = Result<void, ProfileError>;
