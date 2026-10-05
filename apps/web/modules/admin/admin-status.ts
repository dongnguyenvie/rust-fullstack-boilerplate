import { MemberStatus } from '~/graphql/graphql';

export type PillTone = 'danger' | 'warning' | 'success' | 'plum' | 'muted';

const PILL_TONES: Record<PillTone, string> = {
  danger: 'bg-destructive/12 text-destructive',
  warning: 'bg-warning/15 text-warning',
  success: 'bg-success/12 text-success',
  plum: 'bg-plum-50 text-accent-foreground',
  muted: 'bg-secondary text-muted-foreground',
};

/**
 * Soft status pill (mockup section 06): a tinted fill with the AA text shade
 * of the same hue, in both modes. Spread onto `<Badge>` or a `badgeCell`.
 */
export function pill(tone: PillTone, extra?: string): { variant: 'outline'; class: string } {
  return { variant: 'outline', class: ['border-transparent px-2.5 py-0.5 text-[11px] font-extrabold', PILL_TONES[tone], extra].filter(Boolean).join(' ') };
}

/** Pill per member status (ACC status table): sanctions read as danger, inactive states as muted. */
export const MEMBER_STATUS_BADGE: Record<MemberStatus, { variant: 'outline'; class: string }> = {
  [MemberStatus.ACTIVE]: pill('success'),
  [MemberStatus.ONBOARDING]: pill('plum'),
  [MemberStatus.PAUSED]: pill('muted'),
  [MemberStatus.HIDDEN]: pill('warning'),
  [MemberStatus.SUSPENDED]: pill('warning'),
  [MemberStatus.BANNED]: pill('danger'),
  [MemberStatus.DELETED]: pill('muted', 'line-through'),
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
