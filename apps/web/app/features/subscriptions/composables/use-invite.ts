import { applyInviteCode, myInvite } from '~/core/api/__generated__/member/subscriptions/subscriptions';
import type { MyInvite } from '~/core/api/__generated__/member/models';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { onMounted, ref } from 'vue';

/** Invite a friend (SUB-31..36): the member's link and progress, and entering someone else's code. */
export function useInvite() {
  const invite = ref<MyInvite | null>(null);
  /** Set only while nothing is on screen; a failed refetch keeps the invite already shown. */
  const loadFailure = ref<ApiFailure | null>(null);
  const failure = ref<ApiFailure | null>(null);

  async function refresh() {
    try {
      invite.value = (await myInvite()).invite;
      loadFailure.value = null;
    } catch (error) {
      loadFailure.value = invite.value ? null : errorFailure(error);
    }
  }

  async function applyCode(code: string): Promise<ApiFailure | null> {
    failure.value = null;
    try {
      invite.value = (await applyInviteCode({ code })).invite;
      return null;
    } catch (error) {
      failure.value = errorFailure(error);
      return failure.value;
    }
  }

  onMounted(refresh);
  return { invite, loadFailure, failure, refresh, applyCode };
}
