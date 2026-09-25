import { MemberStatus } from '~/graphql/graphql';

/** Badge look per member status (ACC status table): sanctions read as destructive, inactive states as muted. */
export const MEMBER_STATUS_BADGE: Record<MemberStatus, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; class?: string }> = {
  [MemberStatus.ACTIVE]: { variant: 'outline', class: 'border-success/40 text-success' },
  [MemberStatus.ONBOARDING]: { variant: 'secondary' },
  [MemberStatus.PAUSED]: { variant: 'secondary' },
  [MemberStatus.HIDDEN]: { variant: 'outline', class: 'border-warning/50 text-warning' },
  [MemberStatus.SUSPENDED]: { variant: 'outline', class: 'border-destructive/50 text-destructive' },
  [MemberStatus.BANNED]: { variant: 'destructive' },
  [MemberStatus.DELETED]: { variant: 'secondary', class: 'line-through' },
};

/** ADM-9 status filter order. */
export const MEMBER_STATUSES: MemberStatus[] = [
  MemberStatus.ONBOARDING,
  MemberStatus.ACTIVE,
  MemberStatus.PAUSED,
  MemberStatus.HIDDEN,
  MemberStatus.SUSPENDED,
  MemberStatus.BANNED,
  MemberStatus.DELETED,
];
