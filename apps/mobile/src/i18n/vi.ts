import type { Resources } from './en';
import { vi as shell } from './shell/vi';
import { vi as auth } from '@/features/auth/i18n/vi';
import { vi as onboarding } from '@/features/onboarding/i18n/vi';
import { vi as photos } from '@/features/photos/i18n/vi';
import { vi as discover } from '@/features/discover/i18n/vi';
import { vi as matches } from '@/features/matches/i18n/vi';
import { vi as chat } from '@/features/chat/i18n/vi';
import { vi as calls } from '@/features/calls/i18n/vi';
import { vi as profile } from '@/features/profile/i18n/vi';
import { vi as profileCard } from '@/features/profile-card/i18n/vi';
import { vi as subscriptions } from '@/features/subscriptions/i18n/vi';
import { vi as notifications } from '@/features/notifications/i18n/vi';
import { vi as settings } from '@/features/settings/i18n/vi';
import { vi as appStatus } from '@/features/app-status/i18n/vi';
import { vi as legal } from '@/features/legal/i18n/vi';
import { vi as support } from '@/features/support/i18n/vi';
import { vi as verification } from '@/features/verification/i18n/vi';
import { vi as safety } from '@/features/safety/i18n/vi';

/** Every VI message, in the shape of `en` (ENG-493). */
export const vi: Resources = {
  ...shell,
  auth,
  onboarding,
  photos,
  discover,
  matches,
  chat,
  calls,
  profile,
  profileCard,
  subscriptions,
  notifications,
  settings,
  appStatus,
  legal,
  support,
  verification,
  safety,
};
