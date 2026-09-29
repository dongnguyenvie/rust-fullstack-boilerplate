import { EntitlementStatus } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import {
  ACTIVE_WITHIN_DAYS,
  AGE_OPEN_ENDED,
  DISTANCE_JITTER,
  EARTH_RADIUS_KM,
  KM_PER_DEGREE,
  LIKED_YOU_FRONT_SHARE,
  MIN_APPROVED_PHOTOS,
} from './discovery.constants';

export interface DeckViewer {
  id: string;
  lat: number;
  lng: number;
  gender: string;
  interestedIn: string[];
  birthday: Date;
}

/** One rung of the widen ladder: the viewer's own side of the filters (DIS-4). */
export interface DeckFilters {
  maxDistanceKm: number;
  ageMin: number;
  ageMax: number;
}

export interface DeckQueryInput {
  viewer: DeckViewer;
  filters: DeckFilters;
  excludeIds: string[];
  likedYouIds: string[];
  /** Super likers, newest first: always at the very front, in that order (DIS-42). */
  superLikedYouIds: string[];
  /** DIS-103: how many members with a running Boost may still lead this page. */
  boostedCap: number;
  /** DIS-115: plans whose stored passport moves the candidate (`PASSPORT`). */
  passportPlans: string[];
  /** UTC day (YYYY-MM-DD) seeding the per-viewer jitter. */
  day: string;
  limit: number;
}

export interface DeckRow {
  id: string;
  distance_km: number;
  /** The member has a running Boost (DIS-103). */
  boosted: boolean;
  /** Rank among the boosted members of this query; the first `boostedCap` lead. */
  boost_rank: number;
}

/** Latitude/longitude box that contains every point within `km` of the centre. */
export function boundingBox(lat: number, lng: number, km: number) {
  const dLat = km / KM_PER_DEGREE;
  const latMin = Math.max(-90, lat - dLat);
  const latMax = Math.min(90, lat + dLat);
  // Near the poles every longitude is in reach.
  const worstLat = Math.min(89.9, Math.max(Math.abs(latMin), Math.abs(latMax)));
  const dLng = km / (KM_PER_DEGREE * Math.cos((worstLat * Math.PI) / 180));
  if (dLng >= 180) return { latMin, latMax, lngMin: -180, lngMax: 180, wraps: false };
  let lngMin = lng - dLng;
  let lngMax = lng + dLng;
  const wraps = lngMin < -180 || lngMax > 180;
  if (lngMin < -180) lngMin += 360;
  if (lngMax > 180) lngMax -= 360;
  return { latMin, latMax, lngMin, lngMax, wraps };
}

/**
 * The deck query (DIS-2..5, DIS-10): everything is decided in the database.
 * The bounding box uses the `users(lat, lng)` and `passports(lat, lng)` indexes
 * (a passporting candidate is at their passport city, DIS-114), haversine then
 * trims the box to the true radius, and both sides' filters are applied before ordering.
 *
 * Order: members who super liked the viewer (newest first), then up to
 * `boostedCap` members with a running Boost (DIS-103), then a share of
 * the members who liked the viewer, then by how
 * recently active (24 h / 7 d / 30 d), then by distance blurred with a
 * per-viewer, per-day jitter so two viewers (or two days) do not see the same deck.
 */
export function deckQuery(input: DeckQueryInput): Prisma.Sql {
  const { viewer, filters, day, limit } = input;
  const box = boundingBox(viewer.lat, viewer.lng, filters.maxDistanceKm);
  const inBox = (alias: string) => {
    const lat = Prisma.raw(`${alias}.lat`);
    const lng = Prisma.raw(`${alias}.lng`);
    const lngBox = box.wraps
      ? Prisma.sql`(${lng} >= ${box.lngMin}::float8 OR ${lng} <= ${box.lngMax}::float8)`
      : Prisma.sql`${lng} BETWEEN ${box.lngMin}::float8 AND ${box.lngMax}::float8`;
    return Prisma.sql`${lat} BETWEEN ${box.latMin}::float8 AND ${box.latMax}::float8 AND ${lngBox}`;
  };
  const passportStatuses = [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE];
  // Deterministic 0..1 per (viewer, day, salt, candidate): same deck all day, different next day.
  const jitter = (salt: string) =>
    Prisma.sql`((('x' || substr(md5(${viewer.id} || ${day} || ${salt} || c.id::text), 1, 8))::bit(32)::bigint)::float8 / 4294967296.0)`;
  const viewerAge = Prisma.sql`date_part('year', age(CURRENT_DATE, ${viewer.birthday}::date))`;
  const exclude = Prisma.sql`${input.excludeIds}::uuid[]`;
  const likedYou = Prisma.sql`${input.likedYouIds}::uuid[]`;
  const superLikedYou = Prisma.sql`${input.superLikedYouIds}::uuid[]`;

  return Prisma.sql`
    SELECT c.id, c.distance_km, c.boosted, c.boost_rank::int AS boost_rank
    FROM (
    -- DIS-103: rank boosted members (super likers already lead) so only the first few jump ahead.
    SELECT c.*, row_number() OVER (
      PARTITION BY (c.boosted AND c.id <> ALL(${superLikedYou})) ORDER BY ${jitter('boost')}
    ) AS boost_rank
    FROM (
      SELECT
        u.id,
        ${EARTH_RADIUS_KM}::float8 * 2 * asin(least(1, sqrt(
          power(sin(radians(COALESCE(pp.lat, u.lat) - ${viewer.lat}::float8) / 2), 2) +
          cos(radians(${viewer.lat}::float8)) * cos(radians(COALESCE(pp.lat, u.lat))) *
          power(sin(radians(COALESCE(pp.lng, u.lng) - ${viewer.lng}::float8) / 2), 2)
        ))) AS distance_km,
        ds.max_distance_km AS their_max_km,
        COALESCE(u.last_active_at, u.location_updated_at, u.updated_at) AS active_at,
        EXISTS (
          SELECT 1 FROM boosts b WHERE b.user_id = u.id AND b.starts_at <= now() AND b.ends_at > now()
        ) AS boosted
      FROM users u
      JOIN discovery_settings ds ON ds.user_id = u.id
      -- DIS-114, DIS-115: a traveller still entitled to Passport is at their passport city.
      LEFT JOIN passports pp ON pp.user_id = u.id AND EXISTS (
        SELECT 1 FROM entitlements e
        WHERE e.user_id = u.id
          AND e.status = ANY(${passportStatuses}::text[])
          AND e.expires_at > now()
          AND e.plan = ANY(${input.passportPlans}::text[])
      )
      WHERE u.status = 'ACTIVE'
        AND u.deleted_at IS NULL
        AND u.onboarding_completed_at IS NOT NULL
        AND u.id <> ${viewer.id}::uuid
        AND u.id <> ALL(${exclude})
        -- Candidates by box: real locations (users index) and passports (passports index);
        -- the distance check below keeps only the location that applies.
        AND u.id IN (
          SELECT x.id FROM users x WHERE ${inBox('x')}
          UNION ALL
          SELECT p.user_id FROM passports p WHERE ${inBox('p')}
        )
        AND u.gender = ANY(${viewer.interestedIn}::text[])
        AND ${viewer.gender} = ANY(u.interested_in)
        AND date_part('year', age(CURRENT_DATE, u.birthday)) >= ${filters.ageMin}
        AND (${filters.ageMax} >= ${AGE_OPEN_ENDED} OR date_part('year', age(CURRENT_DATE, u.birthday)) <= ${filters.ageMax})
        AND ${viewerAge} >= ds.age_min
        AND (ds.age_max >= ${AGE_OPEN_ENDED} OR ${viewerAge} <= ds.age_max)
        AND (
          SELECT count(*) FROM photos p
          WHERE p.user_id = u.id AND p.deleted_at IS NULL AND p.moderation_status = 'APPROVED'
        ) >= ${MIN_APPROVED_PHOTOS}
    ) c
    WHERE c.distance_km <= ${filters.maxDistanceKm}
      AND c.distance_km <= c.their_max_km
      AND c.active_at >= now() - make_interval(days => ${ACTIVE_WITHIN_DAYS})
    ) c
    ORDER BY
      CASE
        WHEN c.id = ANY(${superLikedYou}) THEN 0
        WHEN c.boosted AND c.boost_rank <= ${input.boostedCap} THEN 1
        WHEN c.id = ANY(${likedYou}) AND ${jitter('liked')} < ${LIKED_YOU_FRONT_SHARE}::float8 THEN 2
        WHEN c.active_at >= now() - interval '24 hours' THEN 3
        WHEN c.active_at >= now() - interval '7 days' THEN 4
        ELSE 5
      END,
      CASE WHEN c.boosted AND c.boost_rank <= ${input.boostedCap} THEN c.boost_rank END NULLS LAST,
      array_position(${superLikedYou}, c.id) NULLS LAST,
      c.distance_km * (1 - ${DISTANCE_JITTER / 2}::float8 + ${DISTANCE_JITTER}::float8 * ${jitter('dist')}),
      c.id
    LIMIT ${limit}`;
}
