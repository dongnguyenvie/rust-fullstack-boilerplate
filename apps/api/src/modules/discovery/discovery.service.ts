import { Injectable, Logger } from '@nestjs/common';
import { BOOST_RULES, MemberStatus } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { ProfilesService } from '../profiles/profiles.service';
import { PASSPORT_PLANS, PassportService } from '../users/passport';
import { BoostService } from './boost.service';
import { DeckCard, DiscoveryDeck } from './dtos/deck.dto';
import { deckQuery, type DeckFilters, type DeckRow, type DeckViewer } from './deck.query';
import { decodeCursor, encodeCursor } from './discovery.cursor';
import {
  AGE_FLOOR,
  AGE_OPEN_ENDED,
  DECK_PAGE_DEFAULT,
  DECK_PAGE_MAX,
  DISCOVERY_ERRORS,
  MAX_DISTANCE_KM,
  PREVIEW_DISTANCE_KM,
  SERVED_MAX,
  SERVED_TTL_S,
  WIDEN_AGE_YEARS,
  WIDEN_DISTANCE_FACTORS,
  servedKey,
} from './discovery.constants';
import { DiscoveryError } from './discovery.error';
import { DiscoveryExclusions } from './discovery-exclusion.provider';

interface Rung {
  filters: DeckFilters;
  distance: boolean;
  age: boolean;
}

/**
 * The card deck (DIS-1..5, DIS-10, DIS-20..23). Candidates come from one raw
 * query per widen rung; cards are `ProfilesService.publicProfiles`, which also
 * drops blocked pairs, so a rung is re-queried until the page is full.
 */
@Injectable()
export class DiscoveryService {
  private readonly logger = new Logger(DiscoveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly profiles: ProfilesService,
    private readonly exclusions: DiscoveryExclusions,
    private readonly boosts: BoostService,
    private readonly passports: PassportService,
  ) {}

  async deck(viewerId: string, first = DECK_PAGE_DEFAULT, after?: string | null): Promise<DiscoveryDeck> {
    const size = Math.min(Math.max(Math.trunc(first) || DECK_PAGE_DEFAULT, 1), DECK_PAGE_MAX);
    const user = await this.prisma.user.findUnique({
      where: { id: viewerId },
      select: { status: true, lat: true, lng: true, gender: true, interestedIn: true, birthday: true },
    });
    if (!user || user.status === MemberStatus.ONBOARDING) {
      throw new DiscoveryError(DISCOVERY_ERRORS.onboardingRequired);
    }
    if (user.status === MemberStatus.PAUSED) {
      return { cards: [], nextCursor: null, widened: null, exhausted: true, paused: true };
    }
    if (user.lat === null || user.lng === null) throw new DiscoveryError(DISCOVERY_ERRORS.locationRequired);
    if (!user.gender || !user.birthday) throw new DiscoveryError(DISCOVERY_ERRORS.onboardingRequired);

    // DIS-113: while a passport applies, the viewer is at the passport city.
    const passport = (await this.passports.applied([viewerId])).get(viewerId);
    const viewer: DeckViewer = {
      id: viewerId,
      lat: passport?.lat ?? user.lat,
      lng: passport?.lng ?? user.lng,
      gender: user.gender,
      interestedIn: user.interestedIn,
      birthday: user.birthday,
    };
    const settings = await this.profiles.myDiscoverySettings(viewerId);
    const ladder = buildLadder(
      { maxDistanceKm: settings.maxDistanceKm, ageMin: settings.ageMin, ageMax: settings.ageMax },
      settings.widenWhenEmpty,
    );

    const cursor = decodeCursor(after);
    const day = cursor?.day ?? new Date().toISOString().slice(0, 10);
    let step = Math.min(cursor?.step ?? 0, ladder.length - 1);

    const [excluded, served, likedYouIds, superLikedYouIds] = await Promise.all([
      this.exclusions.excludedUserIds(viewerId),
      cursor ? this.servedIds(viewerId) : this.resetServed(viewerId),
      this.exclusions.likedViewerIds(viewerId),
      this.exclusions.superLikedViewerIds(viewerId),
    ]);
    const skip = new Set<string>([...excluded, ...served]);
    const superLiked = new Set(superLikedYouIds);
    // DIS-103: boosted members may lead at most this many cards of the page.
    let boostedLeft = Math.max(1, Math.floor(size * BOOST_RULES.pageShare));

    const cards: DeckCard[] = [];
    let reached = step;
    for (; step < ladder.length && cards.length < size; step++) {
      reached = step;
      // A rung can lose rows to blocks (publicProfiles); ask again until it runs dry or the page is full.
      for (let guard = 0; guard < 5 && cards.length < size; guard++) {
        const need = size - cards.length;
        const rows = await this.prisma.$queryRaw<DeckRow[]>(
          deckQuery({
            viewer,
            filters: ladder[step]!.filters,
            excludeIds: [...skip],
            likedYouIds,
            superLikedYouIds,
            boostedCap: boostedLeft,
            passportPlans: PASSPORT_PLANS,
            day,
            limit: need + 5,
          }),
        );
        if (!rows.length) break;
        const ids = rows.map((r) => r.id);
        ids.forEach((id) => skip.add(id));
        const found = await this.profiles.publicProfiles(viewerId, ids);
        for (const id of ids) {
          const card = found.get(id);
          if (card && cards.length < size) cards.push({ ...card, superLikedYou: superLiked.has(id) });
          else if (card) skip.delete(id); // fetched but not used: still unserved
        }
        const used = new Set(cards.map((c) => c.userId));
        boostedLeft -= rows.filter((r) => r.boosted && r.boost_rank <= boostedLeft && used.has(r.id) && !superLiked.has(r.id)).length;
        boostedLeft = Math.max(0, boostedLeft);
        if (rows.length < need + 5) break;
      }
    }

    const servedIds = cards.map((c) => c.userId);
    await Promise.all([this.markServed(viewerId, servedIds), this.boosts.recordViews(servedIds)]);
    const rung = ladder[reached]!;
    const exhausted = cards.length < size;
    return {
      cards,
      nextCursor: exhausted ? null : encodeCursor({ step: reached, day }),
      widened: cards.length && (rung.distance || rung.age) ? { distance: rung.distance, age: rung.age } : null,
      exhausted,
      paused: false,
    };
  }

  /**
   * PRO-40: the viewer's own card exactly as the deck renders it: approved
   * photos only, distance fixed to 1 km (none while passporting, DIS-114), never super liked.
   */
  async myCardPreview(viewerId: string): Promise<DeckCard> {
    const card = (await this.profiles.publicProfiles(viewerId, [viewerId])).get(viewerId);
    if (!card) throw new DiscoveryError(DISCOVERY_ERRORS.onboardingRequired);
    return { ...card, distanceKm: card.passportPlace ? null : PREVIEW_DISTANCE_KM, superLikedYou: false };
  }

  /** DIS-11: a first-page fetch (no cursor) starts a fresh pass, so the served set is cleared. */
  private async resetServed(viewerId: string): Promise<string[]> {
    try {
      await this.redis.getClient().del(servedKey(viewerId));
    } catch (error) {
      this.logger.warn(`served set not reset: ${(error as Error).message}`);
    }
    return [];
  }

  private async servedIds(viewerId: string): Promise<string[]> {
    try {
      return await this.redis.getClient().smembers(servedKey(viewerId));
    } catch (error) {
      this.logger.warn(`served set unavailable: ${(error as Error).message}`);
      return [];
    }
  }

  private async markServed(viewerId: string, ids: string[]) {
    if (!ids.length) return;
    try {
      const key = servedKey(viewerId);
      const client = this.redis.getClient();
      await client.sadd(key, ...ids);
      await client.expire(key, SERVED_TTL_S);
      if ((await client.scard(key)) > SERVED_MAX) await client.spop(key, 50);
    } catch (error) {
      this.logger.warn(`served set not saved: ${(error as Error).message}`);
    }
  }
}

/**
 * Rung 0 is the viewer's own filters. With `widenWhenEmpty`: distance steps up
 * to the cap, then the age range grows by ±2 years at the cap. Genders and the
 * candidate's own filters never move (DIS-21).
 */
export function buildLadder(base: DeckFilters, widen: boolean): Rung[] {
  const ladder: Rung[] = [{ filters: base, distance: false, age: false }];
  if (!widen) return ladder;
  const distances = [...WIDEN_DISTANCE_FACTORS.map((f) => Math.round(base.maxDistanceKm * f)), MAX_DISTANCE_KM]
    .map((d) => Math.min(MAX_DISTANCE_KM, d))
    .filter((d, i, all) => d > base.maxDistanceKm && all.indexOf(d) === i)
    .sort((a, b) => a - b);
  for (const maxDistanceKm of distances) {
    ladder.push({ filters: { ...base, maxDistanceKm }, distance: true, age: false });
  }
  const capDistance = Math.max(base.maxDistanceKm, MAX_DISTANCE_KM);
  const ageMin = Math.max(AGE_FLOOR, base.ageMin - WIDEN_AGE_YEARS);
  const ageMax = base.ageMax >= AGE_OPEN_ENDED ? base.ageMax : Math.min(AGE_OPEN_ENDED, base.ageMax + WIDEN_AGE_YEARS);
  if (ageMin !== base.ageMin || ageMax !== base.ageMax) {
    ladder.push({ filters: { maxDistanceKm: capDistance, ageMin, ageMax }, distance: capDistance > base.maxDistanceKm, age: true });
  }
  return ladder;
}
