import type { MemberStatus } from '@repo/core';
import type {
  Action,
  AdminAccountInfo,
  AdminPhoto,
  AdminSessionInfo,
  AdminSignInMethod,
  AdminSubscription,
  AdminUserSections,
  AppealReport,
  AuditEntry,
  FlagItem,
  ReportMade,
} from '~/core/api/__generated__/admin/models';
import { adminAuditLog } from '~/core/api/__generated__/admin/admin-audit/admin-audit';
import { adminUser } from '~/core/api/__generated__/admin/admin-users/admin-users';
import type { ApiFailure } from '~/core/api/api-errors';
import { adminCall } from '~/features/admin';
import { type MaybeRefOrGetter, ref, toValue, watch } from 'vue';

/*
 * The member detail endpoint answers typed sections (`AdminUserSections`, admin.md Member detail);
 * they are read once into `AdminUserDetail`, the shape the detail tabs show.
 */

export interface AdminUserPhoto extends AdminPhoto {
  screeningStatus: string | null;
  screeningLabels: unknown;
}

export type AdminUserReport = AppealReport;
export type AdminUserReportMade = ReportMade;
export type AdminUserFlag = FlagItem;
export type AdminUserSanction = Action;
export type AdminUserSession = AdminSessionInfo;

export interface AdminUserDetail {
  id: string;
  account: Omit<AdminAccountInfo, 'signInMethods' | 'status'> & {
    status: MemberStatus;
    signInMethods: AdminSignInMethod[];
  };
  profile: {
    firstName: string | null;
    age: number | null;
    birthday: string | null;
    gender: string | null;
    locale: string | null;
    bio: string | null;
    jobTitle: string | null;
    interests: string[];
  };
  onBanList: boolean;
  photos: AdminUserPhoto[];
  subscription: AdminSubscription;
  counts: Record<string, number>;
  reportsReceived: AdminUserReport[];
  /** Reports the member filed; the API gives the reported member's id only, no name. */
  reportsMade: AdminUserReportMade[];
  flags: AdminUserFlag[];
  sanctions: AdminUserSanction[];
  moderationHistory: AuditEntry[];
  sessions: AdminUserSession[];
}

function toDetail(id: string, sections: AdminUserSections, history: AuditEntry[]): AdminUserDetail {
  const { account, member, profile, reports, swipes, matches, chat } = sections;
  const screenings = new Map((sections.photoScreenings ?? []).map((row) => [row.photoId, row]));
  const reportsReceived = reports.reports ?? [];
  return {
    id,
    account: {
      ...account,
      status: account.status as MemberStatus,
      signInMethods: account.signInMethods ?? [],
    },
    profile: {
      firstName: member.firstName,
      age: member.age,
      birthday: member.birthday,
      gender: member.gender,
      locale: member.locale,
      bio: profile.bio,
      jobTitle: profile.jobTitle,
      interests: profile.interests ?? [],
    },
    onBanList: sections.banList.onBanList,
    photos: (sections.photos ?? []).map((photo) => {
      const screening = screenings.get(photo.id);
      return {
        ...photo,
        screeningStatus: screening?.status ?? null,
        screeningLabels: screening?.labels ?? null,
      };
    }),
    subscription: sections.subscription,
    counts: {
      swipes: swipes.swipes,
      likes: swipes.likes,
      matches: matches.matches,
      messagesSent: chat.messagesSent,
      reportsReceived: reportsReceived.length,
    },
    reportsReceived,
    reportsMade: reports.made ?? [],
    flags: reports.flags ?? [],
    sanctions: sections.sanctions ?? [],
    moderationHistory: history,
    sessions: sections.sessions ?? [],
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
