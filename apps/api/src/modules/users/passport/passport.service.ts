import { Inject, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  PaidFeature,
  Locale,
  MemberStatus,
  SubscriptionTier,
  TIER_ENTITLEMENTS,
  UserErrorCode,
} from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@modules/subscriptions/entitlements';
import { SUBSCRIPTION_EVENTS, type SubscriptionEvent } from '@modules/subscriptions/subscriptions.events';
import { UserError } from '../users.errors';
import { USER_EVENTS, type UserLifecycleEvent } from '../users.events';
import { PassportStatus, Place, PLACE_SEARCH_DEFAULT, PLACE_SEARCH_MAX } from './dtos/passport.dto';
import type { SetPassportLocationInput } from './dtos/set-passport-location.input';
import { GEOCODING_PROVIDER, type GeocodingProvider, type GeoPlace } from './geocoding';
import {
  PASSPORT_CHANGE_WINDOW_S,
  PASSPORT_CHANGES_PER_DAY,
  PASSPORT_RECENT_MAX,
  PASSPORT_SNAP_KM,
  PLACE_QUERY_MIN,
} from './passport.constants';

/** Plans whose members may passport; the deck query checks these in SQL (DIS-115). */
export const PASSPORT_PLANS: string[] = Object.values(SubscriptionTier).filter((t) =>
  TIER_ENTITLEMENTS[t].includes(PaidFeature.PASSPORT),
);

/** Statuses that may set a passport (DIS-111). */
const PASSPORT_STATUSES: string[] = [MemberStatus.ACTIVE, MemberStatus.PAUSED];

const countryNames = new Map<string, Intl.DisplayNames>();

/** Country name in the member's locale, from Node's ICU data. */
function countryName(code: string, locale: string): string {
  const lang = locale === Locale.VI ? Locale.VI : Locale.EN;
  let names = countryNames.get(lang);
  if (!names) countryNames.set(lang, (names = new Intl.DisplayNames([lang], { type: 'region' })));
  return names.of(code) ?? code;
}

export function toPlace(place: GeoPlace, locale: string): Place {
  return {
    id: place.id,
    name: place.name,
    countryCode: place.countryCode,
    countryName: countryName(place.countryCode, locale),
  };
}

/**
 * Passport (DIS-110..115): a member with `PASSPORT` swipes from a catalog city.
 * The deck reads `passports` directly (with the plan check in SQL); profiles
 * ask `applied` for the cities to show instead of a distance.
 */
@Injectable()
export class PassportService {
  private readonly logger = new Logger(PassportService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(GEOCODING_PROVIDER) private readonly geocoding: GeocodingProvider,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  async searchPlaces(userId: string, query: string, first = PLACE_SEARCH_DEFAULT): Promise<Place[]> {
    if (query.trim().length < PLACE_QUERY_MIN) return [];
    const limit = Math.min(Math.max(Math.trunc(first) || PLACE_SEARCH_DEFAULT, 1), PLACE_SEARCH_MAX);
    const [places, locale] = await Promise.all([this.geocoding.search(query, limit), this.localeOf(userId)]);
    return places.map((p) => toPlace(p, locale));
  }

  async status(userId: string): Promise<PassportStatus> {
    const [row, canUsePassport, locale, recents] = await Promise.all([
      this.prisma.passport.findUnique({ where: { userId } }),
      this.entitlements.has(userId, PaidFeature.PASSPORT),
      this.localeOf(userId),
      this.prisma.passportRecent.findMany({
        where: { userId },
        orderBy: { usedAt: 'desc' },
        take: PASSPORT_RECENT_MAX,
      }),
    ]);
    let active = row;
    // DIS-115: a passport the member is no longer entitled to is cleared on read.
    if (row && !canUsePassport) {
      await this.prisma.passport.deleteMany({ where: { userId } });
      active = null;
    }
    const activePlace = active ? await this.geocoding.get(active.placeId) : null;
    const recent = (await Promise.all(recents.map((r) => this.geocoding.get(r.placeId)))).filter(
      (p): p is GeoPlace => !!p,
    );
    return {
      active: activePlace ? toPlace(activePlace, locale) : null,
      setAt: activePlace ? active!.setAt : null,
      recent: recent.map((p) => toPlace(p, locale)),
      canUsePassport,
    };
  }

  async set(userId: string, input: SetPassportLocationInput): Promise<PassportStatus> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
    if (!user || !PASSPORT_STATUSES.includes(user.status))
      throw new UserError(UserErrorCode.ONBOARDING_REQUIRED);
    if (!(await this.entitlements.has(userId, PaidFeature.PASSPORT)))
      throw new UserError(UserErrorCode.ENTITLEMENT_REQUIRED);
    const place = await this.resolve(input);
    if (!place) throw new UserError(UserErrorCode.PLACE_NOT_FOUND);

    const current = await this.prisma.passport.findUnique({ where: { userId }, select: { placeId: true } });
    if (current?.placeId !== place.id) {
      // DIS-118: only real moves count; the limiter fails open when Redis is down.
      const key = `passport:changes:${userId}`;
      if (!(await this.rateLimiter.consume(key, PASSPORT_CHANGES_PER_DAY, PASSPORT_CHANGE_WINDOW_S))) {
        const retryAfterSeconds = await this.rateLimiter.retryAfter(key, PASSPORT_CHANGE_WINDOW_S);
        throw new UserError(UserErrorCode.RATE_LIMITED, { retryAfterSeconds });
      }
      const now = new Date();
      const location = { placeId: place.id, lat: place.lat, lng: place.lng, setAt: now };
      await this.prisma.$transaction([
        this.prisma.passport.upsert({ where: { userId }, create: { userId, ...location }, update: location }),
        this.prisma.passportRecent.upsert({
          where: { userId_placeId: { userId, placeId: place.id } },
          create: { userId, placeId: place.id, usedAt: now },
          update: { usedAt: now },
        }),
      ]);
      await this.trimRecents(userId);
    }
    return this.status(userId);
  }

  async clear(userId: string): Promise<PassportStatus> {
    await this.prisma.passport.deleteMany({ where: { userId } });
    return this.status(userId);
  }

  /**
   * DIS-113, DIS-114: the passport city of each member whose passport applies
   * (stored and still entitled, cached read of SUB-15). Members at home are absent.
   */
  async applied(userIds: string[]): Promise<Map<string, GeoPlace>> {
    const result = new Map<string, GeoPlace>();
    if (!userIds.length) return result;
    const rows = await this.prisma.passport.findMany({ where: { userId: { in: [...new Set(userIds)] } } });
    const entitled = await Promise.all(
      rows.map((r) => this.entitlements.has(r.userId, PaidFeature.PASSPORT)),
    );
    for (const [i, row] of rows.entries()) {
      const place = entitled[i] ? await this.geocoding.get(row.placeId) : null;
      if (place) result.set(row.userId, place);
    }
    return result;
  }

  /** DIS-115: a plan back to Free sends the member home; recents stay. */
  @OnEvent(SUBSCRIPTION_EVENTS.ended)
  async onSubscriptionEnded({ userId }: SubscriptionEvent): Promise<void> {
    try {
      await this.prisma.passport.deleteMany({ where: { userId } });
    } catch (error) {
      this.logger.error(`Passport reset for ${userId} failed: ${(error as Error).message}`);
    }
  }

  /** DIS-112: the account purge removes the passport and its recents. */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      await this.prisma.$transaction([
        this.prisma.passport.deleteMany({ where: { userId } }),
        this.prisma.passportRecent.deleteMany({ where: { userId } }),
      ]);
    } catch (error) {
      this.logger.error(`Passport purge for ${userId} failed: ${(error as Error).message}`);
    }
  }

  private async resolve(input: SetPassportLocationInput): Promise<GeoPlace | null> {
    if (input.placeId) return this.geocoding.get(input.placeId);
    const { lat, lng } = input;
    if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return this.geocoding.nearest(lat, lng, PASSPORT_SNAP_KM);
  }

  private async trimRecents(userId: string): Promise<void> {
    const keep = await this.prisma.passportRecent.findMany({
      where: { userId },
      orderBy: { usedAt: 'desc' },
      take: PASSPORT_RECENT_MAX,
      select: { placeId: true },
    });
    await this.prisma.passportRecent.deleteMany({
      where: { userId, placeId: { notIn: keep.map((k) => k.placeId) } },
    });
  }

  private async localeOf(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { locale: true } });
    return user?.locale ?? Locale.EN;
  }
}
