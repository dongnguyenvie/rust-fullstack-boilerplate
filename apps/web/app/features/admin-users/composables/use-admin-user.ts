import type { MemberStatus } from '@repo/core';
import type { AuditEntry } from '~/core/api/__generated__/admin/models';
import { adminAuditLog } from '~/core/api/__generated__/admin/admin-audit/admin-audit';
import { adminUser } from '~/core/api/__generated__/admin/admin-users/admin-users';
import type { ApiFailure } from '~/core/api/api-errors';
import { adminCall } from '~/features/admin';
import { type MaybeRefOrGetter, ref, toValue, watch } from 'vue';

/*
 * The member detail endpoint answers one untyped entry per providing module (`sections`); the types
 * below are the shapes those modules send (admin.md Member detail), read once into `AdminUserDetail`.
 */

interface AccountSection {
  status: MemberStatus;
  suspendedUntil: string | null;
  createdAt: string;
  lastActiveAt: string | null;
  deletedAt: string | null;
  purgeAfter: string | null;
  email: string | null;
  signInMethods: { provider: string; email: string | null; createdAt: string }[];
}

interface MemberSection {
  firstName: string | null;
  age: number | null;
  birthday: string | null;
  gender: string | null;
  locale: string | null;
}

interface ProfileSection {
  bio: string | null;
  jobTitle: string | null;
  interests: string[];
}

export interface AdminUserPhoto {
  id: string;
  position: number;
  moderationStatus: string;
  rejectionReason: string | null;
  moderatedAt: string | null;
  url: string | null;
  deletedAt: string | null;
  createdAt: string;
  screeningStatus: string | null;
  screeningLabels: string[] | null;
}

interface SubscriptionSection {
  tier: string;
  expiresAt: string | null;
  status: string | null;
}

export interface AdminUserReport {
  id: string;
  reasons: string[];
  status: string;
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AdminUserFlag {
  id: string;
  type: string;
  priority: string;
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AdminUserSanction {
  id: string;
  type: string;
  reason: string;
  note: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface AdminUserSession {
  id: string;
  deviceName: string | null;
  platform: string;
  appVersion: string | null;
  ip: string | null;
  lastUsedAt: string;
  createdAt: string;
}

export interface AdminUserDetail {
  id: string;
  account: AccountSection;
  profile: MemberSection & ProfileSection;
  photos: AdminUserPhoto[];
  subscription: SubscriptionSection;
  counts: Record<string, number>;
  reportsReceived: AdminUserReport[];
  flags: AdminUserFlag[];
  sanctions: AdminUserSanction[];
  moderationHistory: AuditEntry[];
  sessions: AdminUserSession[];
}

function section<T>(sections: Record<string, unknown>, name: string, fallback: T): T {
  const value = sections[name];
  return value === undefined || value === null ? fallback : (value as T);
}

function toDetail(id: string, sections: Record<string, unknown>, history: AuditEntry[]): AdminUserDetail {
  const account = section<AccountSection>(sections, 'account', {
    status: 'DELETED' as MemberStatus,
    suspendedUntil: null,
    createdAt: '',
    lastActiveAt: null,
    deletedAt: null,
    purgeAfter: null,
    email: null,
    signInMethods: [],
  });
  const member = section<Partial<MemberSection>>(sections, 'member', {});
  const profile = section<Partial<Omit<ProfileSection, 'interests'>> & { interests?: string[] | null }>(
    sections,
    'profile',
    {},
  );
  const reports = section<{ reports?: AdminUserReport[] | null; flags?: AdminUserFlag[] | null }>(
    sections,
    'reports',
    {},
  );
  const swipes = section<{ swipes?: number; likes?: number }>(sections, 'swipes', {});
  const matches = section<{ matches?: number }>(sections, 'matches', {});
  const chat = section<{ messagesSent?: number }>(sections, 'chat', {});
  const reportsReceived = reports.reports ?? [];
  return {
    id,
    account: { ...account, signInMethods: account.signInMethods ?? [] },
    profile: {
      firstName: member.firstName ?? null,
      age: member.age ?? null,
      birthday: member.birthday ?? null,
      gender: member.gender ?? null,
      locale: member.locale ?? null,
      bio: profile.bio ?? null,
      jobTitle: profile.jobTitle ?? null,
      interests: profile.interests ?? [],
    },
    photos: (section<AdminUserPhoto[] | null>(sections, 'photos', []) ?? []).map((photo) => ({
      ...photo,
      screeningStatus: photo.screeningStatus ?? null,
      screeningLabels: photo.screeningLabels ?? [],
    })),
    subscription: section<SubscriptionSection>(sections, 'subscription', {
      tier: 'FREE',
      expiresAt: null,
      status: null,
    }),
    counts: {
      swipes: swipes.swipes ?? 0,
      likes: swipes.likes ?? 0,
      matches: matches.matches ?? 0,
      messagesSent: chat.messagesSent ?? 0,
      reportsReceived: reportsReceived.length,
    },
    reportsReceived,
    flags: reports.flags ?? [],
    sanctions: section<AdminUserSanction[] | null>(sections, 'sanctions', []) ?? [],
    moderationHistory: history,
    sessions: section<AdminUserSession[] | null>(sections, 'sessions', []) ?? [],
  };
}

/** One member's detail (ADM-17, ADM-19). `reload` runs after every action so the page shows the new state. */
export function useAdminUser(id: MaybeRefOrGetter<string>) {
  const user = ref<AdminUserDetail | null>(null);
  const loading = ref(true);
  const failure = ref<ApiFailure | null>(null);

  async function refresh() {
    const userId = toValue(id);
    const [detail, history] = await Promise.all([
      adminCall(() => adminUser(userId)),
      adminCall(() => adminAuditLog({ targetUserId: userId, first: 50 })),
    ]);
    loading.value = false;
    failure.value = detail.failure;
    if (!detail.failure) {
      user.value = toDetail(detail.data.id, detail.data.sections, history.data?.data ?? []);
    }
  }

  watch(
    () => toValue(id),
    () => {
      loading.value = true;
      user.value = null;
      void refresh();
    },
    { immediate: true },
  );

  return { user, loading, failure, refresh };
}
