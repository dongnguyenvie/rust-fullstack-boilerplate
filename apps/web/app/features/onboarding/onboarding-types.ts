import type { Gender } from '@repo/core';
import type { MyAccount } from '~/core/api/__generated__/member/models';

/** What the wizard reads of `me` (PRO-1, PRO-2): the API's account with the gender vocabulary typed. */
export type OnboardingMe = Omit<MyAccount, 'gender' | 'interestedIn'> & {
  gender: Gender | null;
  interestedIn: Gender[];
};

export function toOnboardingMe(me: MyAccount): OnboardingMe {
  return { ...me, gender: me.gender as Gender | null, interestedIn: (me.interestedIn ?? []) as Gender[] };
}
