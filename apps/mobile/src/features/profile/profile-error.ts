import { type ApiError, type Result } from '@/core/api';

/** API error of a profile save; `fieldErrors` name the field (PRO-38a, PRO-74). */
export type ProfileError = ApiError;

export type ProfileResult = Result<void, ProfileError>;
