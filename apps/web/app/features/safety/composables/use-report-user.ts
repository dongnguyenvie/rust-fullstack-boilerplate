import { useMutation } from 'villus';
import { ReportUserDocument, type ReportReason } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import type { SafetyTarget } from '../safety-types';

/** SAF-9..17: files a report with its context and, from a chat, the conversation id; it also blocks (SAF-10). */
export function useReportUser() {
  const { execute, isFetching } = useMutation(ReportUserDocument);

  async function report(
    target: SafetyTarget,
    reason: ReportReason,
    details: string | null,
  ): Promise<ApiFailure | null> {
    const { error } = await execute({
      input: {
        userId: target.userId,
        reason,
        details,
        context: target.context,
        conversationId: target.conversationId ?? null,
      },
    });
    return error ? operationFailure(error) : null;
  }

  return { pending: isFetching, report };
}
