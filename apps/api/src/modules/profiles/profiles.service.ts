import { Inject, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  ageOn,
  dateOnlyFromDate,
  DEFAULT_LOCALE,
  DISCOVERY_LIMITS,
  PaidFeature,
  Gender,
  LookingFor,
  MemberStatus,
  ProfileErrorCode,
} from '@repo/core';
import type { DiscoveryPreference, Profile, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { PhotosService, ProfileVideosService } from '@modules/photos';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@core/entitlements/entitlement.port';
import { PassportService, toPlace, USER_EVENTS, type UserLifecycleEvent } from '@modules/users';
import { BLOCK_CHECKER, type BlockChecker } from './block.checker';
import { DiscoverySettings, ProfilePromptAnswer, PublicProfile } from './dtos/profile.dto';
import { UpdateDiscoverySettingsInput } from './dtos/update-discovery-settings.input';
import { ProfileError } from './profiles.errors';
import { isBadgeValid, RECENTLY_ACTIVE_WINDOW_MS } from './profiles.constants';
import { toLifestyle, toPromptAnswer } from './utils/profiles.util';
import { SpotifyService } from './spotify/spotify.service';

/** Statuses whose profile other members may open: matches and chats keep working while paused or hidden. */
const VISIBLE_STATUSES: string[] = [MemberStatus.ACTIVE, MemberStatus.PAUSED, MemberStatus.HIDDEN];

const publicUserSelect = {
  id: true,
  status: true,
  firstName: true,
  birthday: true,
  gender: true,
  lat: true,
  lng: true,
  lastActiveAt: true,
} satisfies Prisma.UserSelect;

/**
 * The public profile other members see (discovery, matches, chats, P2.1, P3.4),
 * discovery settings (PRO-50..55) and the profile side of the account
 * lifecycle (default settings on onboarding, ACC-61 purge). The member's own
 * profile fields (PRO-30..38) and pause (PRO-60..63) are `MyProfileService`.
 * Onboarding basics (name, birthday, gender, who to meet, location) live on the
 * user row and are edited through the users module.
 */
@Injectable()
export class ProfilesService {
  private readonly logger = new Logger(ProfilesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
    private readonly videos: ProfileVideosService,
    private readonly spotify: SpotifyService,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    private readonly passports: PassportService,
  ) {}

  async myDiscoverySettings(userId: string): Promise<DiscoverySettings> {
    const user = await this.member(userId);
    const row = await this.prisma.discoveryPreference.findUnique({ where: { userId } });
    return toSettingsOutput(row ?? defaultSettings(userId, user.birthday), user.interestedIn as Gender[]);
  }

  /** PRO-50..52. The genders shown are the member's `interestedIn`, so they are saved on the user row. */
  async updateDiscoverySettings(
    userId: string,
    input: UpdateDiscoverySettingsInput,
  ): Promise<DiscoverySettings> {
    const user = await this.member(userId);
    const current =
      (await this.prisma.discoveryPreference.findUnique({ where: { userId } })) ??
      defaultSettings(userId, user.birthday);

    const maxDistanceKm = input.maxDistanceKm ?? current.maxDistanceKm;
    const ageMin = input.ageMin ?? current.ageMin;
    const ageMax = input.ageMax ?? current.ageMax;
    const widenWhenEmpty = input.widenWhenEmpty ?? current.widenWhenEmpty;

    if (
      maxDistanceKm < DISCOVERY_LIMITS.maxDistanceMinKm ||
      maxDistanceKm > DISCOVERY_LIMITS.maxDistanceMaxKm
    ) {
      throw new ProfileError(ProfileErrorCode.INVALID_DISTANCE);
    }
    if (ageMin < DISCOVERY_LIMITS.ageMin || ageMax > DISCOVERY_LIMITS.ageMax || ageMin > ageMax) {
      throw new ProfileError(ProfileErrorCode.INVALID_AGE_RANGE);
    }

    const values = { maxDistanceKm, ageMin, ageMax, widenWhenEmpty };
    await this.prisma.$transaction([
      this.prisma.discoveryPreference.upsert({
        where: { userId },
        create: { userId, ...values },
        update: values,
      }),
      ...(input.showGenders
        ? [
            this.prisma.user.update({
              where: { id: userId },
              data: { interestedIn: [...new Set(input.showGenders)] },
            }),
          ]
        : []),
    ]);
    return this.myDiscoverySettings(userId);
  }

  /** The public view of one member, or `NOT_FOUND` when hidden from this viewer (P3.4). */
  async publicProfile(viewerId: string, userId: string): Promise<PublicProfile> {
    const profile = (await this.publicProfiles(viewerId, [userId])).get(userId);
    if (!profile) throw new ProfileError(ProfileErrorCode.NOT_FOUND);
    return profile;
  }

  /**
   * Batch public view for discovery, matches and chats: a fixed number of
   * queries whatever the size of `userIds`. Members who are not visible (not
   * active / paused / hidden, or a blocked pair with the viewer, P2.1) are
   * absent from the map.
   */
  async publicProfiles(viewerId: string, userIds: string[]): Promise<Map<string, PublicProfile>> {
    const result = new Map<string, PublicProfile>();
    const ids = [...new Set(userIds)];
    if (!ids.length) return result;

    const [viewer, users, blocked] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: viewerId },
        select: { lat: true, lng: true, locale: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: ids }, status: { in: VISIBLE_STATUSES } },
        select: publicUserSelect,
      }),
      this.blocks.blockedAmong(
        viewerId,
        ids.filter((id) => id !== viewerId),
      ),
    ]);
    const visible = users.filter((u) => !blocked.has(u.id));
    if (!visible.length) return result;

    const visibleIds = visible.map((u) => u.id);
    const [profiles, photos, passports, prompts, videos, spotify] = await Promise.all([
      this.prisma.profile.findMany({ where: { userId: { in: [...new Set([...visibleIds, viewerId])] } } }),
      this.photos.visiblePhotos(visibleIds),
      this.passports.applied([...visibleIds, viewerId]),
      this.prisma.profilePrompt.findMany({
        where: { userId: { in: visibleIds } },
        orderBy: [{ userId: 'asc' }, { position: 'asc' }],
      }),
      this.videos.visibleVideos(visibleIds),
      this.spotify.publicSpotify(visibleIds),
    ]);
    const promptsBy = new Map<string, ProfilePromptAnswer[]>();
    for (const row of prompts)
      promptsBy.set(row.userId, [...(promptsBy.get(row.userId) ?? []), toPromptAnswer(row)]);
    // DIS-113: a passporting viewer measures from the passport city.
    const from = passports.get(viewerId) ?? viewer;
    const profileById = new Map(profiles.map((p) => [p.userId, p]));
    const now = new Date();
    // DIS-82: reciprocal opt-out; a viewer who hides their dot sees nobody's.
    const viewerShowsActivity = profileById.get(viewerId)?.showRecentlyActive ?? true;
    const activeSince = now.getTime() - RECENTLY_ACTIVE_WINDOW_MS;
    const hiding = await this.hidingAgeDistance(visible.map((u) => profileById.get(u.id)));

    for (const user of visible) {
      const profile = profileById.get(user.id);
      const hides = hiding.has(user.id);
      const away = passports.get(user.id);
      result.set(user.id, {
        userId: user.id,
        firstName: user.firstName,
        age:
          user.birthday && !(hides && profile?.hideAge) ? ageOn(dateOnlyFromDate(user.birthday), now) : null,
        // DIS-114: a traveller shows their passport city, never a distance.
        distanceKm:
          !away &&
          !(hides && profile?.hideDistance) &&
          from?.lat != null &&
          from.lng != null &&
          user.lat != null &&
          user.lng != null
            ? displayDistanceKm(from.lat, from.lng, user.lat, user.lng)
            : null,
        passportPlace: away ? toPlace(away, viewer?.locale ?? DEFAULT_LOCALE) : null,
        photos: photos.get(user.id) ?? [],
        bio: profile?.bio ?? null,
        interests: profile?.interests ?? [],
        jobTitle: profile?.jobTitle ?? null,
        company: profile?.company ?? null,
        school: profile?.school ?? null,
        heightCm: profile?.heightCm ?? null,
        lookingFor: (profile?.lookingFor as LookingFor | null) ?? null,
        ...toLifestyle(profile),
        prompts: promptsBy.get(user.id) ?? [],
        video: videos.get(user.id) ?? null,
        spotify: spotify.get(user.id) ?? null,
        gender: (profile?.showGender ?? true) ? ((user.gender as Gender | null) ?? null) : null,
        recentlyActive:
          viewerShowsActivity &&
          (profile?.showRecentlyActive ?? true) &&
          (user.lastActiveAt?.getTime() ?? 0) >= activeSince,
        verified: isBadgeValid(profile, photos.get(user.id)?.[0]?.id),
      });
    }
    return result;
  }

  /** PRO-50..51: store the default settings once the birthday is known, so discovery can join on a real row. */
  @OnEvent(USER_EVENTS.onboarded)
  async onOnboarded({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { birthday: true } });
      if (!user) return;
      const { userId: _, ...defaults } = defaultSettings(userId, user.birthday);
      await this.prisma.discoveryPreference.upsert({
        where: { userId },
        create: { userId, ...defaults },
        update: {},
      });
    } catch (error) {
      this.logger.error(`Default discovery settings for ${userId} failed: ${(error as Error).message}`);
    }
  }

  /** ACC-61: the purge removes the member's profile and settings. */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      await this.prisma.$transaction([
        this.prisma.profile.deleteMany({ where: { userId } }),
        this.prisma.profilePrompt.deleteMany({ where: { userId } }),
        this.prisma.discoveryPreference.deleteMany({ where: { userId } }),
      ]);
    } catch (error) {
      this.logger.error(`Profile purge for ${userId} failed: ${(error as Error).message}`);
    }
  }

  /** DIS-86, DIS-87: members with a hide flag stored whose plan still grants it. Filters (DIS-88) never read this. */
  private async hidingAgeDistance(profiles: (Profile | undefined)[]): Promise<Set<string>> {
    const flagged = profiles
      .filter((p): p is Profile => !!p && (p.hideAge || p.hideDistance))
      .map((p) => p.userId);
    const entitled = await Promise.all(
      flagged.map((id) => this.entitlements.has(id, PaidFeature.HIDE_AGE_DISTANCE)),
    );
    return new Set(flagged.filter((_, i) => entitled[i]));
  }

  /** The member's status, birthday and `interestedIn`; `NOT_FOUND` when missing or deleted. */
  async member(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, birthday: true, interestedIn: true },
    });
    if (!user || user.status === MemberStatus.DELETED) throw new ProfileError(ProfileErrorCode.NOT_FOUND);
    return user;
  }
}

/** PRO-51: own age ± 5, clamped to 18–80; the full range when the birthday is unknown. */
function defaultSettings(
  userId: string,
  birthday: Date | null,
): Omit<DiscoveryPreference, 'createdAt' | 'updatedAt'> {
  const { ageMin: lo, ageMax: hi, ageDefaultSpread: spread } = DISCOVERY_LIMITS;
  const age = birthday ? ageOn(dateOnlyFromDate(birthday), new Date()) : null;
  const clamp = (n: number) => Math.min(hi, Math.max(lo, n));
  return {
    userId,
    maxDistanceKm: DISCOVERY_LIMITS.maxDistanceDefaultKm,
    ageMin: age === null ? lo : clamp(age - spread),
    ageMax: age === null ? hi : clamp(age + spread),
    widenWhenEmpty: DISCOVERY_LIMITS.widenWhenEmptyDefault,
  };
}

function toSettingsOutput(
  row: Pick<DiscoveryPreference, 'maxDistanceKm' | 'ageMin' | 'ageMax' | 'widenWhenEmpty'>,
  showGenders: Gender[],
): DiscoverySettings {
  return {
    maxDistanceKm: row.maxDistanceKm,
    ageMin: row.ageMin,
    ageMax: row.ageMax,
    widenWhenEmpty: row.widenWhenEmpty,
    showGenders,
  };
}

/** PRO-11: great-circle distance in whole km, rounded up, minimum 1. */
export function displayDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return Math.max(1, Math.ceil(2 * 6371 * Math.asin(Math.sqrt(a))));
}
