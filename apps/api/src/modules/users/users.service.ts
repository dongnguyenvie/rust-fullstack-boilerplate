import { isPhoneUserEmail } from '@modules/auth/utils/email.util';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Gender, Locale, MAX_MEMBER_AGE, MemberStatus, MIN_MEMBER_AGE, OnboardingStep, UserErrorCode } from '@repo/core';
import type { User } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { ConsentService } from '@modules/auth/services/consent.service';
import { PhotosService, PhotoModerationStatus, PHOTOS_MIN } from '@modules/photos';
import { fromDateOnly, toDateOnly } from '@modules/@shared/utils/date.util';
import { assertNoContactInfo } from '@modules/@shared/validators/no-contact-info.validator';
import { UserError } from './users.errors';
import { Me, OnboardingStatus } from './dtos/me.dto';
import { UpdateLocationInput, UpdateOnboardingInput } from './dtos/onboarding.input';
import { AccountDeletionService } from './services/account-deletion.service';
import { UnderageBlockService } from './services/underage-block.service';
import { FIRST_NAME_MAX, FIRST_NAME_PATTERN, LOCATION_THROTTLE_BYPASS_KM, USER_EVENTS, type UserLifecycleEvent } from './users.constants';

/** Default for `USERS_LOCATION_MIN_INTERVAL_S` (PRO-10: at most once per 15 min). */
const LOCATION_MIN_INTERVAL_S = 15 * 60;

/**
 * The member's own account: onboarding basics (PRO-1..12), locale, and the
 * status check other modules use. Deletion lives in `AccountDeletionService`,
 * change email and identities in `IdentitiesService`.
 */
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
    private readonly consents: ConsentService,
    private readonly underage: UnderageBlockService,
    private readonly deletion: AccountDeletionService,
    private readonly config: ConfigService,
    private readonly events: EventEmitter2,
  ) {}

  async me(userId: string): Promise<Me> {
    const user = await this.member(userId);
    return this.toMe(user, await this.onboardingStatus(user));
  }

  /**
   * True only for `ACTIVE` members: onboarded, visible, not paused, hidden,
   * suspended, banned or deleted. Discovery, swipes and likes-you filter on this.
   */
  async isActiveMember(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
    return user?.status === MemberStatus.ACTIVE;
  }

  /** PRO-2: partial save of the name, gender and who-to-meet steps. Also how they are edited later. */
  async updateOnboarding(userId: string, input: UpdateOnboardingInput): Promise<Me> {
    await this.member(userId);
    const data: { firstName?: string; gender?: Gender; interestedIn?: Gender[] } = {};
    if (input.firstName !== undefined) data.firstName = this.firstName(input.firstName);
    if (input.gender !== undefined) data.gender = input.gender;
    if (input.interestedIn !== undefined) data.interestedIn = [...new Set(input.interestedIn)];
    if (Object.keys(data).length) await this.prisma.user.update({ where: { id: userId }, data });
    return this.me(userId);
  }

  /**
   * PRO-4 / P1: computes the age in UTC. Under 18 deletes the account at once and
   * blocks its identities for 365 days. After confirmation the birthday is immutable.
   */
  async confirmBirthday(userId: string, birthday: string): Promise<Me> {
    const user = await this.member(userId);
    if (user.birthdayConfirmedAt) throw new UserError(UserErrorCode.BIRTHDAY_LOCKED);

    const age = ageOn(birthday, new Date());
    if (age < 0 || age > MAX_MEMBER_AGE) throw new UserError(UserErrorCode.INVALID_BIRTHDAY);

    const identities = await this.prisma.identity.findMany({ where: { userId } });
    if (age < MIN_MEMBER_AGE || (await this.underage.isBlocked(identities))) {
      await this.deletion.deleteUnderage(userId, identities);
      throw new UserError(UserErrorCode.UNDERAGE);
    }

    // The where clause makes a concurrent second confirm a no-op instead of a change.
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, birthdayConfirmedAt: null },
      data: { birthday: fromDateOnly(birthday), birthdayConfirmedAt: new Date() },
    });
    if (!count) throw new UserError(UserErrorCode.BIRTHDAY_LOCKED);
    return this.me(userId);
  }

  /**
   * PRO-8 / PRO-10: stores the coordinates as given. Updates closer together than
   * `USERS_LOCATION_MIN_INTERVAL_S` are ignored unless the member moved more than 1 km.
   */
  async updateLocation(userId: string, input: UpdateLocationInput): Promise<Me> {
    const { lat, lng } = input;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new UserError(UserErrorCode.INVALID_LOCATION);
    }
    const timeZone = input.timeZone && isTimeZone(input.timeZone) ? input.timeZone : undefined;
    const user = await this.member(userId);

    const now = new Date();
    const minIntervalMs = this.locationMinIntervalS() * 1000;
    const recent =
      user.locationUpdatedAt && user.lat !== null && user.lng !== null
        ? now.getTime() - user.locationUpdatedAt.getTime() < minIntervalMs
        : false;
    const moved = recent ? distanceKm(user.lat!, user.lng!, lat, lng) > LOCATION_THROTTLE_BYPASS_KM : true;

    if (!recent || moved) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { lat, lng, locationUpdatedAt: now, ...(timeZone ? { timeZone } : {}) },
      });
    } else if (timeZone && timeZone !== user.timeZone) {
      await this.prisma.user.update({ where: { id: userId }, data: { timeZone } });
    }
    return this.me(userId);
  }

  /** PRO-9: every step done plus current consent → status `ACTIVE`, `onboardingCompletedAt = now`. */
  async completeOnboarding(userId: string): Promise<Me> {
    const user = await this.member(userId);
    if (user.onboardingCompletedAt) return this.me(userId);

    const status = await this.onboardingStatus(user);
    if (status.nextStep !== OnboardingStep.DONE) {
      throw new UserError(UserErrorCode.ONBOARDING_INCOMPLETE, { nextStep: status.nextStep });
    }
    if (!(await this.consents.hasCurrent(userId))) {
      throw new UserError(UserErrorCode.ONBOARDING_INCOMPLETE, { consentRequired: true });
    }

    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, onboardingCompletedAt: null, status: MemberStatus.ONBOARDING },
      data: { status: MemberStatus.ACTIVE, onboardingCompletedAt: new Date() },
    });
    if (count) this.events.emit(USER_EVENTS.onboarded, { userId } satisfies UserLifecycleEvent);
    return this.me(userId);
  }

  async updateLocale(userId: string, locale: Locale): Promise<Me> {
    await this.member(userId);
    await this.prisma.user.update({ where: { id: userId }, data: { locale } });
    return this.me(userId);
  }

  /** PRO-1 / PRO-2: the first step that is not complete. */
  async onboardingStatus(user: User): Promise<OnboardingStatus> {
    const nextStep = await this.nextStep(user);
    return { completed: !!user.onboardingCompletedAt, nextStep };
  }

  private async nextStep(user: User): Promise<OnboardingStep> {
    if (!user.firstName) return OnboardingStep.NAME;
    if (!user.birthdayConfirmedAt) return OnboardingStep.BIRTHDAY;
    if (!user.gender) return OnboardingStep.GENDER;
    if (!user.interestedIn.length) return OnboardingStep.INTERESTED_IN;
    const photos = await this.photos.myPhotos(user.id);
    const usable = photos.filter((p) => p.moderationStatus !== PhotoModerationStatus.REJECTED).length;
    if (usable < PHOTOS_MIN) return OnboardingStep.PHOTOS;
    if (user.lat === null || user.lng === null) return OnboardingStep.LOCATION;
    return OnboardingStep.DONE;
  }

  /** The caller's own row; a deleted or purged account answers NOT_FOUND (its sessions are revoked anyway). */
  private async member(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status === MemberStatus.DELETED) throw new UserError(UserErrorCode.NOT_FOUND);
    return user;
  }

  /** PRO-3: 1–30 characters after trimming; letters, spaces, `-`, `'`; then the contact-info rules (PRO-70). */
  private firstName(raw: string): string {
    const name = raw.trim().replace(/\s+/g, ' ').normalize('NFC');
    const length = [...name].length;
    if (length < 1 || length > FIRST_NAME_MAX || !FIRST_NAME_PATTERN.test(name)) {
      throw new UserError(UserErrorCode.INVALID_FIRST_NAME);
    }
    assertNoContactInfo(name, 'firstName');
    return name;
  }

  private locationMinIntervalS(): number {
    const raw = Number.parseInt(this.config.get<string>('USERS_LOCATION_MIN_INTERVAL_S') ?? '', 10);
    return Number.isFinite(raw) && raw >= 0 ? raw : LOCATION_MIN_INTERVAL_S;
  }

  private toMe(user: User, onboarding: OnboardingStatus): Me {
    return {
      id: user.id,
      email: isPhoneUserEmail(user.email) ? null : user.email,
      phone: user.phone,
      status: user.status as MemberStatus,
      firstName: user.firstName,
      birthday: user.birthday ? toDateOnly(user.birthday) : null,
      birthdayConfirmedAt: user.birthdayConfirmedAt,
      gender: user.gender as Gender | null,
      interestedIn: user.interestedIn as Gender[],
      lat: user.lat,
      lng: user.lng,
      locationUpdatedAt: user.locationUpdatedAt,
      timeZone: user.timeZone,
      locale: (user.locale as Locale) ?? Locale.EN,
      onboardingCompletedAt: user.onboardingCompletedAt,
      onboarding,
    };
  }
}

/** P1.1: whole years from `birthday` (YYYY-MM-DD) to the UTC calendar day of `now`. Negative for a future date. */
export function ageOn(birthday: string, now: Date): number {
  const [y = 0, m = 0, d = 0] = birthday.split('-').map(Number);
  const ty = now.getUTCFullYear();
  const tm = now.getUTCMonth() + 1;
  const td = now.getUTCDate();
  if (y > ty || (y === ty && (m > tm || (m === tm && d > td)))) return -1;
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

function isTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
