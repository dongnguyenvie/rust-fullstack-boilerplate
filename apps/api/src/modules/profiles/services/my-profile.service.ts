import { Inject, Injectable } from '@nestjs/common';
import {
  PaidFeature,
  isInterest,
  LIFESTYLE_FIELD_KEYS,
  LookingFor,
  MemberStatus,
  PROFILE_LIMITS,
  PROMPT_LIMITS,
  isActivePrompt,
  ProfileErrorCode,
} from '@repo/core';
import type { Profile, ProfilePrompt, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { assertNoContactInfo } from '@shared/validators/no-contact-info.validator';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@core/entitlements/entitlement.port';
import { MyProfile, ProfilePromptAnswer } from '../dtos/profile.dto';
import { ProfilePromptInput, UpdateProfileInput } from '../dtos/update-profile.input';
import { ProfileError } from '../profiles.errors';
import { ProfilesService } from '../profiles.service';
import { toLifestyle, toPromptAnswer } from '../utils/profiles.util';

/** Text fields, their limit (PRO-30, PRO-32..34) and the name reported with `TEXT_CONTACT_INFO`. */
const TEXT_FIELDS = [
  { key: 'bio', max: PROFILE_LIMITS.bioMax },
  { key: 'jobTitle', max: PROFILE_LIMITS.jobTitleMax },
  { key: 'company', max: PROFILE_LIMITS.companyMax },
  { key: 'school', max: PROFILE_LIMITS.schoolMax },
] as const;

/**
 * The member's own profile: fields (PRO-30..38), prompts (PRO-140..142),
 * interests and lifestyle (PRO-80..83), the paid hide / incognito flags
 * (DIS-85, DIS-90) and pause (PRO-60..63). The member lookup is
 * `ProfilesService.member`.
 */
@Injectable()
export class MyProfileService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    private readonly profiles: ProfilesService,
  ) {}

  async myProfile(userId: string): Promise<MyProfile> {
    const user = await this.profiles.member(userId);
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
    await this.profiles.member(userId);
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

  /** PRO-60: `ACTIVE` → `PAUSED`. Idempotent; any other status (onboarding, hidden, suspended, …) is refused. */
  async pauseProfile(userId: string): Promise<MyProfile> {
    const user = await this.profiles.member(userId);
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
    const user = await this.profiles.member(userId);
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

  private refusePause(status: string): never {
    if (status === MemberStatus.ONBOARDING) throw new ProfileError(ProfileErrorCode.ONBOARDING_REQUIRED);
    throw new ProfileError(ProfileErrorCode.PAUSE_NOT_ALLOWED);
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
