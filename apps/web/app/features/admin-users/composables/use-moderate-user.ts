import { AdminModerateUserDocument, type SanctionInput } from '~/graphql';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { adminRequest } from '../../admin/admin-client';

/** Warn / clear content / suspend / ban / restore a member from their page (ADM-13, MOD-16). */
export function useModerateUser() {
  async function moderate(userId: string, sanction: SanctionInput, note: string): Promise<ApiFailure | null> {
    return (await adminRequest(AdminModerateUserDocument, { input: { ...sanction, userId, note } })).failure;
  }

  return { moderate };
}
