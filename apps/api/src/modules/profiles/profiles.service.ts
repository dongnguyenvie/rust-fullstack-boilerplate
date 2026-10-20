import { Inject, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  ageOn,
  dateOnlyFromDate,
  DEFAULT_LOCALE,
  DISCOVERY_LIMITS,
  PaidFeature,
  Gender,
  isInterest,
  LIFESTYLE_FIELD_KEYS,
  type LifestyleField,
  LookingFor,
  MemberStatus,
  PROFILE_LIMITS,
  PROMPT_LIMITS,
  isActivePrompt,
  ProfileErrorCode,
} from '@repo/core';
import type { DiscoveryPreference, Profile, ProfilePrompt, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { PhotosService, ProfileVideosService } from '@modules/photos';
import { assertNoContactInfo } from '@shared/validators/no-contact-info.validator';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@modules/subscriptions/entitlements';
import { PassportService, toPlace } from '@modules/users/passport';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import { BLOCK_CHECKER, type BlockChecker } from './block.checker';
import { DiscoverySettings, MyProfile, ProfilePromptAnswer, PublicProfile } from './dtos/profile.dto';
import { ProfilePromptInput, UpdateProfileInput } from './dtos/update-profile.input';
import { UpdateDiscoverySettingsInput } from './dtos/update-discovery-settings.input';
import { ProfileError } from './profiles.errors';
import { isBadgeValid, RECENTLY_ACTIVE_WINDOW_MS } from './profiles.constants';
import { SpotifyService } from './spotify/spotify.service';

/** Statuses whose profile other members may open: matches and chats keep working while paused or hidden. */
const VISIBLE_STATUSES: string[] = [MemberStatus.ACTIVE, MemberStatus.PAUSED, MemberStatus.HIDDEN];

/** Text fields, their limit (PRO-30, PRO-32..34) and the name reported with `TEXT_CONTACT_INFO`. */
const TEXT_FIELDS = [
  { key: 'bio', max: PROFILE_LIMITS.bioMax },
  { key: 'jobTitle', max: PROFILE_LIMITS.jobTitleMax },
  { key: 'company', max: PROFILE_LIMITS.companyMax },
  { key: 'school', max: PROFILE_LIMITS.schoolMax },
] as const;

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
 * Profile fields (PRO-30..38), discovery settings (PRO-50..55), pause
 * (PRO-60..63) and the public profile other members see. Onboarding basics
 * (name, birthday, gender, who to meet, location) live on the user row and are
 * edited through the users module.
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

  async myProfile(userId: string): Promise<MyProfile> {
    const user = await this.member(userId);
    const [profile, prompts, canHideAgeDistance, canGoIncognito] = await Promise.all([
      this.prisma.profile.findUnique({ where: { userId } }),
      this.prisma.profilePrompt.findMany({ where: { userId }, orderBy: { position: 'asc' } }),
      this.entitlements.has(userId, PaidFeature.HIDE_AGE_DISTANCE),
      this.entitlements.has(userId, PaidFeature.INCOGNITO),
    ]);
    return toMyProfile(profile, prompts, user.status, { canHideAgeDistance, canGoIncognito });
  }

  /** Partial save. Nothing is stored when any field breaks a rule (PRO-74). */
  async updateProfile(userId: string, input: UpdateProfileInput): Promise<MyProfile> {
    await this.member(userId);
    const data: Prisma.ProfileUncheckedUpdateInput = {};

    for (const { key, max } of TEXT_FIELDS) {
      const raw = input[key];
      if (raw === undefined) continue;
      const value = cleanText(raw);
      if (value !== null) {
        if ([...value].length > max)
          throw new ProfileError(ProfileErrorCode.INVALID_PROFILE_FIELD, { field: key, max });
        assertNoContactInfo(value, key);
      }
      data[key] = value;
    }

    if (input.heightCm !== undefined) {
      const h = input.heightCm;
      if (h !== null && (h < PROFILE_LIMITS.heightMinCm || h > PROFILE_LIMITS.heightMaxCm)) {
        throw new ProfileError(ProfileErrorCode.INVALID_PROFILE_FIELD, { field: 'heightCm' });
      }
      data.heightCm = h;
    }

    if (input.lookingFor !== undefined) data.lookingFor = input.lookingFor;
    if (input.showGender !== undefined) data.showGender = input.showGender;
    if (input.showRecentlyActive !== undefined) data.showRecentlyActive = input.showRecentlyActive;
    // DIS-85: turning a flag on is paid; turning it off, or re-sending a stored value, is always allowed.
    if (input.hideAge || input.hideDistance) {
      const stored = await this.prisma.profile.findUnique({
        where: { userId },
        select: { hideAge: true, hideDistance: true },
      });
      const turnsOn = (input.hideAge && !stored?.hideAge) || (input.hideDistance && !stored?.hideDistance);
      if (turnsOn && !(await this.entitlements.has(userId, PaidFeature.HIDE_AGE_DISTANCE))) {
        throw new ProfileError(ProfileErrorCode.ENTITLEMENT_REQUIRED, {
          entitlement: PaidFeature.HIDE_AGE_DISTANCE,
        });
      }
    }
    if (input.hideAge !== undefined) data.hideAge = input.hideAge;
    if (input.hideDistance !== undefined) data.hideDistance = input.hideDistance;
    // DIS-90: same rule for incognito.
    if (input.incognito) {
      const stored = await this.prisma.profile.findUnique({ where: { userId }, select: { incognito: true } });
      if (!stored?.incognito && !(await this.entitlements.has(userId, PaidFeature.INCOGNITO))) {
        throw new ProfileError(ProfileErrorCode.ENTITLEMENT_REQUIRED, { entitlement: PaidFeature.INCOGNITO });
      }
    }
    if (input.incognito !== undefined) data.incognito = input.incognito;
    // PRO-83: enum values are checked by GraphQL; null clears.
    for (const key of LIFESTYLE_FIELD_KEYS) {
      if (input[key] !== undefined) data[key] = input[key];
    }

    if (input.interests !== undefined) {
      const keys = [...new Set((input.interests ?? []).map((k) => k.trim().toLowerCase()))];
      const unknown = keys.filter((k) => !isInterest(k));
      if (unknown.length) throw new ProfileError(ProfileErrorCode.INVALID_INTEREST, { keys: unknown });
      if (keys.length > PROFILE_LIMITS.interestsMax) {
        throw new ProfileError(ProfileErrorCode.INVALID_INTEREST, { max: PROFILE_LIMITS.interestsMax });
      }
      data.interests = keys;
    }

    const prompts =
      input.prompts !== undefined ? await this.checkPrompts(userId, input.prompts ?? []) : undefined;

    if (Object.keys(data).length || prompts) {
      await this.prisma.$transaction(async (tx) => {
        await tx.profile.upsert({
          where: { userId },
          create: { ...(data as Prisma.ProfileUncheckedCreateInput), userId },
          update: data,
        });
        if (prompts) {
          await tx.profilePrompt.deleteMany({ where: { userId } });
          if (prompts.length) {
            await tx.profilePrompt.createMany({
              data: prompts.map((p, position) => ({ userId, promptKey: p.key, answer: p.answer, position })),
            });
          }
        }
      });
    }
    return this.myProfile(userId);
  }

  /** PRO-141, PRO-142: up to 3 distinct catalog keys, 1–150 characters each, text rules applied. */
  private async checkPrompts(userId: string, input: ProfilePromptInput[]): Promise<ProfilePromptAnswer[]> {
    if (input.length > PROMPT_LIMITS.answersMax) {
      throw new ProfileError(ProfileErrorCode.INVALID_PROMPT, { max: PROMPT_LIMITS.answersMax });
    }
    // A retired prompt may stay on a profile that already answered it (PRO-140).
    const stored = new Set(
      (await this.prisma.profilePrompt.findMany({ where: { userId }, select: { promptKey: true } })).map(
        (p) => p.promptKey,
      ),
    );
    const seen = new Set<string>();
    return input.map((item, index) => {
      const key = item.key.trim();
      if (seen.has(key) || !(isActivePrompt(key) || stored.has(key))) {
        throw new ProfileError(ProfileErrorCode.INVALID_PROMPT, { keys: [key] });
      }
      seen.add(key);
      const field = `prompts.${index}`;
      const answer = cleanText(item.answer)?.replace(/\n{2,}/g, '\n') ?? null;
      if (!answer || [...answer].length > PROMPT_LIMITS.answerMax) {
        throw new ProfileError(ProfileErrorCode.INVALID_PROFILE_FIELD, {
          field,
          max: PROMPT_LIMITS.answerMax,
        });
      }
      assertNoContactInfo(answer, field);
      return { key, answer };
    });
  }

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

  /** PRO-60: `ACTIVE` → `PAUSED`. Idempotent; any other status (onboarding, hidden, suspended, …) is refused. */
  async pauseProfile(userId: string): Promise<MyProfile> {
    const user = await this.member(userId);
    if (user.status === MemberStatus.PAUSED) return this.myProfile(userId);
    if (user.status !== MemberStatus.ACTIVE) this.refusePause(user.status);

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: userId, status: MemberStatus.ACTIVE },
        data: { status: MemberStatus.PAUSED },
      });
      if (!count) throw new ProfileError(ProfileErrorCode.PAUSE_NOT_ALLOWED);
      await tx.profile.upsert({
        where: { userId },
        create: { userId, pausedAt: now },
        update: { pausedAt: now },
      });
    });
    return this.myProfile(userId);
  }

  /** PRO-63: `PAUSED` → `ACTIVE` at once. Idempotent for an active member. */
  async resumeProfile(userId: string): Promise<MyProfile> {
    const user = await this.member(userId);
    if (user.status === MemberStatus.ACTIVE) return this.myProfile(userId);
    if (user.status !== MemberStatus.PAUSED) this.refusePause(user.status);

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: userId, status: MemberStatus.PAUSED },
        data: { status: MemberStatus.ACTIVE },
      });
      if (!count) throw new ProfileError(ProfileErrorCode.PAUSE_NOT_ALLOWED);
      await tx.profile.updateMany({ where: { userId }, data: { pausedAt: null } });
    });
    return this.myProfile(userId);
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

  private refusePause(status: string): never {
    if (status === MemberStatus.ONBOARDING) throw new ProfileError(ProfileErrorCode.ONBOARDING_REQUIRED);
    throw new ProfileError(ProfileErrorCode.PAUSE_NOT_ALLOWED);
  }

  private async member(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, birthday: true, interestedIn: true },
    });
    if (!user || user.status === MemberStatus.DELETED) throw new ProfileError(ProfileErrorCode.NOT_FOUND);
    return user;
  }
}

/** Trim and collapse whitespace runs (newlines kept, at most one blank line); empty → null. */
function cleanText(raw: string | null): string | null {
  if (raw === null) return null;
  const value = raw
    .normalize('NFC')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return value || null;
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

/** PRO-80: stored as the enum key strings; null = prefer not to say. */
type LifestyleOutput = Pick<MyProfile, LifestyleField>;

function toLifestyle(profile: Profile | null | undefined): LifestyleOutput {
  return {
    smoking: (profile?.smoking as LifestyleOutput['smoking']) ?? null,
    drinking: (profile?.drinking as LifestyleOutput['drinking']) ?? null,
    workout: (profile?.workout as LifestyleOutput['workout']) ?? null,
    pets: (profile?.pets as LifestyleOutput['pets']) ?? null,
    diet: (profile?.diet as LifestyleOutput['diet']) ?? null,
    zodiac: (profile?.zodiac as LifestyleOutput['zodiac']) ?? null,
    religion: (profile?.religion as LifestyleOutput['religion']) ?? null,
  };
}

function toPromptAnswer(row: ProfilePrompt): ProfilePromptAnswer {
  return { key: row.promptKey, answer: row.answer };
}

function toMyProfile(
  profile: Profile | null,
  prompts: ProfilePrompt[],
  status: string,
  can: { canHideAgeDistance: boolean; canGoIncognito: boolean },
): MyProfile {
  return {
    bio: profile?.bio ?? null,
    jobTitle: profile?.jobTitle ?? null,
    company: profile?.company ?? null,
    school: profile?.school ?? null,
    heightCm: profile?.heightCm ?? null,
    lookingFor: (profile?.lookingFor as LookingFor | null) ?? null,
    interests: profile?.interests ?? [],
    ...toLifestyle(profile),
    prompts: prompts.map(toPromptAnswer),
    showGender: profile?.showGender ?? true,
    showRecentlyActive: profile?.showRecentlyActive ?? true,
    hideAge: profile?.hideAge ?? false,
    hideDistance: profile?.hideDistance ?? false,
    canHideAgeDistance: can.canHideAgeDistance,
    incognito: profile?.incognito ?? false,
    canGoIncognito: can.canGoIncognito,
    paused: status === MemberStatus.PAUSED,
    pausedAt: status === MemberStatus.PAUSED ? (profile?.pausedAt ?? null) : null,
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
