import { EntitlementStatus, type ExploreThemeFilter } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import {
  ACTIVE_WITHIN_DAYS,
  AGE_OPEN_ENDED,
  DISTANCE_JITTER,
  EARTH_RADIUS_KM,
  KM_PER_DEGREE,
  LIKED_YOU_FRONT_SHARE,
  MIN_APPROVED_PHOTOS,
  TOP_PICK_COMPLETE_PHOTOS,
  TOP_PICK_WEIGHTS,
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

/** What every candidate query shares: the viewer, one rung of filters and the exclusions (DIS-2..5). */
export interface CandidateQueryInput {
  viewer: DeckViewer;
  filters: DeckFilters;
  excludeIds: string[];
  /** DIS-115: plans whose stored passport moves the candidate (`PASSPORT`). */
  passportPlans: string[];
  /** Extra condition on `u` (users) and `pr` (profiles, may be null), e.g. an Explore theme (DIS-131). */
  where?: Prisma.Sql;
}

export interface DeckQueryInput extends CandidateQueryInput {
  likedYouIds: string[];
  /** Super likers, newest first: always at the very front, in that order (DIS-42). */
  superLikedYouIds: string[];
  /** DIS-103: how many members with a running Boost may still lead this page. */
  boostedCap: number;
  /** The viewer's local day (YYYY-MM-DD) seeding the per-viewer jitter (ENG-89). */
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
 * Every candidate of the viewer for one rung (DIS-2..5): one row per member with
 * `id`, `distance_km`, `active_at` and `boosted`. Everything is decided in the database.
 * The bounding box uses the `users(lat, lng)` and `passports(lat, lng)` indexes
 * (a passporting candidate is at their passport city, DIS-114), haversine then
 * trims the box to the true radius, and both sides' filters are applied.
 */
export function candidatesQuery(input: CandidateQueryInput): Prisma.Sql {
  const { viewer, filters } = input;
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
  const viewerAge = Prisma.sql`date_part('year', age(CURRENT_DATE, ${viewer.birthday}::date))`;
  const exclude = Prisma.sql`${input.excludeIds}::uuid[]`;

  return Prisma.sql`
    SELECT c.id, c.distance_km, c.active_at, c.boosted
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
      JOIN discovery_preferences ds ON ds.user_id = u.id
      LEFT JOIN profiles pr ON pr.user_id = u.id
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
        AND ${input.where ?? Prisma.sql`TRUE`}
    ) c
    WHERE c.distance_km <= ${filters.maxDistanceKm}
      AND c.distance_km <= c.their_max_km
      AND c.active_at >= now() - make_interval(days => ${ACTIVE_WITHIN_DAYS})`;
}

/** Deterministic 0..1 per (viewer, day, salt, candidate `c.id`): same order all day, different next day. */
function dayJitter(viewerId: string, day: string, salt: string): Prisma.Sql {
  return Prisma.sql`((('x' || substr(md5(${viewerId} || ${day} || ${salt} || c.id::text), 1, 8))::bit(32)::bigint)::float8 / 4294967296.0)`;
}

/**
 * The deck query (DIS-2..5, DIS-10) over `candidatesQuery`.
 *
 * Order: members who super liked the viewer (newest first), then up to
 * `boostedCap` members with a running Boost (DIS-103), then a share of
 * the members who liked the viewer, then by how
 * recently active (24 h / 7 d / 30 d), then by distance blurred with a
 * per-viewer, per-day jitter so two viewers (or two days) do not see the same deck.
 */
export function deckQuery(input: DeckQueryInput): Prisma.Sql {
  const { viewer, day, limit } = input;
  const jitter = (salt: string) => dayJitter(viewer.id, day, salt);
  const likedYou = Prisma.sql`${input.likedYouIds}::uuid[]`;
  const superLikedYou = Prisma.sql`${input.superLikedYouIds}::uuid[]`;

  return Prisma.sql`
    SELECT c.id, c.distance_km, c.boosted, c.boost_rank::int AS boost_rank
    FROM (
    -- DIS-103: rank boosted members (super likers already lead) so only the first few jump ahead.
    SELECT c.*, row_number() OVER (
      PARTITION BY (c.boosted AND c.id <> ALL(${superLikedYou})) ORDER BY ${jitter('boost')}
    ) AS boost_rank
    FROM (${candidatesQuery(input)}) c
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

/** PRO-131: the badge holds only while the main approved photo is one the selfie verified (as `isBadgeValid`). */
const verifiedBadge = Prisma.sql`(pr.verified_at IS NOT NULL AND (
  SELECT vp.id::text FROM photos vp
  WHERE vp.user_id = pr.user_id AND vp.deleted_at IS NULL AND vp.moderation_status = 'APPROVED'
  ORDER BY vp.position LIMIT 1
) = ANY(pr.verified_photo_ids))`;

/** DIS-131: an Explore theme as a condition on the candidate (`u`, `pr`). */
export function themeCondition(theme: ExploreThemeFilter, viewerInterests: string[]): Prisma.Sql {
  const conditions: Prisma.Sql[] = [];
  if (theme.lookingFor) conditions.push(Prisma.sql`pr.looking_for = ${theme.lookingFor}`);
  if (theme.verified) conditions.push(verifiedBadge);
  if (theme.sharedInterests) conditions.push(Prisma.sql`pr.interests && ${viewerInterests}::text[]`);
  const any: Prisma.Sql[] = [];
  if (theme.interestsAny?.length) any.push(Prisma.sql`pr.interests && ${[...theme.interestsAny]}::text[]`);
  if (theme.petsAny?.length) any.push(Prisma.sql`pr.pets = ANY(${[...theme.petsAny]}::text[])`);
  if (any.length) conditions.push(Prisma.sql`(${Prisma.join(any, ' OR ')})`);
  // A candidate without a profile row never matches a theme: COALESCE turns the NULLs into false.
  return conditions.length
    ? Prisma.sql`COALESCE(${Prisma.join(conditions, ' AND ')}, false)`
    : Prisma.sql`TRUE`;
}

export interface TopPicksQueryInput extends CandidateQueryInput {
  viewerInterests: string[];
  viewerLookingFor: string | null;
  /** The `TOP_PICKS.timeZone` day (YYYY-MM-DD) of the batch, seeding the tie-break (ENG-89). */
  day: string;
  limit: number;
}

export interface TopPickRow {
  id: string;
  score: number;
}

/** DIS-121, DIS-122: the viewer's candidates at rung 0, best score first. */
export function topPicksQuery(input: TopPicksQueryInput): Prisma.Sql {
  const w = TOP_PICK_WEIGHTS;
  const interests = Prisma.sql`${input.viewerInterests}::text[]`;
  const sharedBase = Math.max(1, Math.min(3, input.viewerInterests.length));
  const completeness = Prisma.sql`(
    (COALESCE(btrim(pr.bio), '') <> '')::int +
    (pr.job_title IS NOT NULL)::int +
    (pr.school IS NOT NULL)::int +
    (pr.height_cm IS NOT NULL)::int +
    (pr.looking_for IS NOT NULL)::int +
    (cardinality(pr.interests) >= 3)::int +
    (num_nonnulls(pr.smoking, pr.drinking, pr.workout, pr.pets, pr.diet, pr.zodiac, pr.religion) >= 3)::int +
    ((
      SELECT count(*) FROM photos p
      WHERE p.user_id = c.id AND p.deleted_at IS NULL AND p.moderation_status = 'APPROVED'
    ) >= ${TOP_PICK_COMPLETE_PHOTOS})::int
  )::float8 / 8`;
  const activity = Prisma.sql`CASE
    WHEN c.active_at >= now() - interval '24 hours' THEN 1
    WHEN c.active_at >= now() - interval '7 days' THEN 0.6
    ELSE 0.2 END`;
  const shared = Prisma.sql`least(1, cardinality(ARRAY(
    SELECT unnest(pr.interests) INTERSECT SELECT unnest(${interests})
  ))::float8 / ${sharedBase})`;
  const sameGoal = Prisma.sql`COALESCE(pr.looking_for = ${input.viewerLookingFor}::text, false)::int`;
  const score = Prisma.sql`(
    ${w.completeness}::float8 * ${completeness} +
    ${w.verified}::float8 * COALESCE(${verifiedBadge}, false)::int +
    ${w.activity}::float8 * ${activity} +
    ${w.sharedInterests}::float8 * ${shared} +
    ${w.lookingFor}::float8 * ${sameGoal}
  )`;

  return Prisma.sql`
    SELECT c.id, ${score} AS score
    FROM (${candidatesQuery(input)}) c
    JOIN profiles pr ON pr.user_id = c.id
    ORDER BY score DESC, ${dayJitter(input.viewer.id, input.day, 'picks')}, c.id
    LIMIT ${input.limit}`;
}
