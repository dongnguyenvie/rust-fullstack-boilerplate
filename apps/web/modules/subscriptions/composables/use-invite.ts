import { useMutation, useQuery } from 'villus';
import { ApplyInviteCodeDocument, MyInviteDocument, type MyInviteQuery } from '~/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';

/** Invite a friend (SUB-31..36): the member's link and progress, and entering someone else's code. */
export function useInvite() {
  const invite = ref<MyInviteQuery['myInvite']['invite'] | null>(null);
  const loadFailed = ref(false);
  const errorCode = ref<string | null>(null);
  const query = useQuery({ query: MyInviteDocument, fetchOnMount: false });
  const apply = useMutation(ApplyInviteCodeDocument);

  async function load() {
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailed.value = !invite.value;
      return;
    }
    loadFailed.value = false;
    invite.value = data.myInvite.invite;
  }

  async function applyCode(code: string): Promise<boolean> {
    errorCode.value = null;
    const { data, error } = await apply.execute({ input: { code } });
    if (error || !data) {
      errorCode.value = error ? operationFailure(error).code : 'UNKNOWN';
      return false;
    }
    invite.value = data.applyInviteCode.invite;
    return true;
  }

  onMounted(load);
  return { invite, loadFailed, errorCode, load, applyCode };
}
