import { en as shell } from './shell/en';
import { en as auth } from '@/features/auth/i18n/en';
import { en as onboarding } from '@/features/onboarding/i18n/en';
import { en as photos } from '@/features/photos/i18n/en';
import { en as discover } from '@/features/discover/i18n/en';
import { en as matches } from '@/features/matches/i18n/en';
import { en as chat } from '@/features/chat/i18n/en';
import { en as calls } from '@/features/calls/i18n/en';
import { en as profile } from '@/features/profile/i18n/en';
import { en as profileCard } from '@/features/profile-card/i18n/en';
import { en as subscriptions } from '@/features/subscriptions/i18n/en';
import { en as notifications } from '@/features/notifications/i18n/en';
import { en as settings } from '@/features/settings/i18n/en';
import { en as appStatus } from '@/features/app-status/i18n/en';
import { en as legal } from '@/features/legal/i18n/en';
import { en as support } from '@/features/support/i18n/en';
import { en as verification } from '@/features/verification/i18n/en';
import { en as safety } from '@/features/safety/i18n/en';

/**
 * Every EN message: the app-shell namespaces (`common`, `tabs`, `errors`) plus one namespace per
 * feature, named after its folder in camelCase and written in `src/features/<feature>/i18n/` (ENG-111, ENG-493).
 */
export const en = {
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

export type Resources = typeof en;
