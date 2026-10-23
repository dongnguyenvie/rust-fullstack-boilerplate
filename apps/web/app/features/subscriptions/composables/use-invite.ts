import { useMutation, useQuery } from 'villus';
import { ApplyInviteCodeDocument, MyInviteDocument, type MyInviteQuery } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { onMounted, ref } from 'vue';

/** Invite a friend (SUB-31..36): the member's link and progress, and entering someone else's code. */
export function useInvite() {
  const invite = ref<MyInviteQuery['myInvite']['invite'] | null>(null);
  /** Set only while nothing is on screen; a failed refetch keeps the invite already shown. */
  const loadFailure = ref<ApiFailure | null>(null);
  const failure = ref<ApiFailure | null>(null);
  const query = useQuery({ query: MyInviteDocument, fetchOnMount: false });
  const apply = useMutation(ApplyInviteCodeDocument);

  async function refresh() {
    const { data, error } = await query.execute();
    if (error || !data) {
      loadFailure.value = invite.value ? null : operationFailure(error);
      return;
    }
    loadFailure.value = null;
    invite.value = data.myInvite.invite;
  }

  async function applyCode(code: string): Promise<ApiFailure | null> {
    failure.value = null;
    const { data, error } = await apply.execute({ input: { code } });
    if (error || !data) {
      failure.value = operationFailure(error);
      return failure.value;
    }
    invite.value = data.applyInviteCode.invite;
    return null;
  }

  onMounted(refresh);
  return { invite, loadFailure, failure, refresh, applyCode };
}
