import { useMutation } from 'villus';
import { BlockUserDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';

/** SAF-1..7: `blockUser`, silent for the other member and permanent. */
export function useBlockUser() {
  const { execute, isFetching } = useMutation(BlockUserDocument);

  async function block(userId: string): Promise<ApiFailure | null> {
    const { error } = await execute({ input: { userId } });
    return error ? operationFailure(error) : null;
  }

  return { pending: isFetching, block };
}
