import type { MeFieldsFragment } from '@/graphql';
import { sessionStore } from '@/core/session';

/** Keeps the routing snapshot in step with the API: a status other than ONBOARDING sends the member to the tabs. */
export async function syncMemberStatus(me: Pick<MeFieldsFragment, 'status'>) {
  const { member } = sessionStore.get();
  if (member && member.status !== me.status)
    await sessionStore.updateMember({ member: { ...member, status: me.status } });
}
