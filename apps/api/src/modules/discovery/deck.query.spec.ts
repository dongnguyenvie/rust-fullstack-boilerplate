import { EXPLORE_THEMES } from '@repo/core';
import {
  boundingBox,
  candidatesQuery,
  deckQuery,
  themeCondition,
  topPicksQuery,
  type DeckQueryInput,
} from './deck.query';
import {
  ACTIVE_WITHIN_DAYS,
  AGE_OPEN_ENDED,
  KM_PER_DEGREE,
  LIKED_YOU_FRONT_SHARE,
  MIN_APPROVED_PHOTOS,
} from './discovery.constants';

const viewer = {
  id: '00000000-0000-0000-0000-00000000000a',
  lat: 10.7769,
  lng: 106.7009,
  gender: 'WOMAN',
  interestedIn: ['MAN'],
  birthday: new Date('1995-06-01T00:00:00.000Z'),
};

function input(o: Partial<DeckQueryInput> = {}): DeckQueryInput {
  return {
    viewer,
    filters: { maxDistanceKm: 25, ageMin: 22, ageMax: 35 },
    excludeIds: ['ex-1', 'ex-2'],
    likedYouIds: ['liker-1'],
    superLikedYouIds: ['super-1'],
    boostedCap: 3,
    passportPlans: ['PLUS', 'GOLD'],
    day: '2026-03-15',
    limit: 15,
    ...o,
  };
}

/** Collapses whitespace so assertions do not depend on the query's indentation. */
const flat = (sql: string) => sql.replace(/\s+/g, ' ');

describe('boundingBox', () => {
  it('contains every point within the radius around the centre', () => {
    const box = boundingBox(10, 106, 111.32);
    expect(box.latMin).toBeCloseTo(9);
    expect(box.latMax).toBeCloseTo(11);
    expect(box.lngMin).toBeLessThan(105);
    expect(box.lngMax).toBeGreaterThan(107);
    expect(box.wraps).toBe(false);
  });

  it('wraps across the antimeridian', () => {
    const box = boundingBox(0, 179.5, 200);
    expect(box.wraps).toBe(true);
    expect(box.lngMin).toBeGreaterThan(0);
    expect(box.lngMax).toBeLessThan(0);
  });

  it('opens every longitude near the poles', () => {
    const box = boundingBox(89.5, 10, 200);
    expect(box).toMatchObject({ latMax: 90, lngMin: -180, lngMax: 180, wraps: false });
  });

  it('clamps latitude to ±90', () => {
    expect(boundingBox(-89.9, 0, 5 * KM_PER_DEGREE).latMin).toBe(-90);
  });
});

describe('candidatesQuery', () => {
  const q = candidatesQuery(input());
  const sql = flat(q.sql);

  it('DIS-2: only active, onboarded, not deleted members with ≥ 2 approved photos, active within 30 days', () => {
    expect(sql).toContain(`u.status = 'ACTIVE'`);
    expect(sql).toContain('u.deleted_at IS NULL');
    expect(sql).toContain('u.onboarding_completed_at IS NOT NULL');
    expect(sql).toContain(`p.moderation_status = 'APPROVED'`);
    expect(sql).toMatch(/\) >= \?/);
    expect(q.values).toContain(MIN_APPROVED_PHOTOS);
    expect(sql).toContain('c.active_at >= now() - make_interval(days => ?)');
    expect(q.values).toContain(ACTIVE_WITHIN_DAYS);
  });

  it('DIS-3: never the viewer and never an excluded id', () => {
    expect(sql).toContain('u.id <> ?::uuid');
    expect(sql).toContain('u.id <> ALL(?::uuid[])');
    expect(q.values).toContainEqual(viewer.id);
    expect(q.values).toContainEqual(['ex-1', 'ex-2']);
  });

  it("DIS-4: genders both ways (C's gender in V's interests and V's gender in C's)", () => {
    expect(sql).toContain('u.gender = ANY(?::text[])');
    expect(sql).toContain('? = ANY(u.interested_in)');
    expect(q.values).toContainEqual(['MAN']);
    expect(q.values).toContain('WOMAN');
  });

  it("DIS-4: distance within both V's and C's max distance", () => {
    expect(sql).toContain('c.distance_km <= ?');
    expect(sql).toContain('c.distance_km <= c.their_max_km');
    expect(sql).toContain('ds.max_distance_km AS their_max_km');
    expect(q.values).toContain(25);
  });

  it('DIS-4: age within both ranges, with 80 open-ended on each side', () => {
    expect(sql).toContain(`date_part('year', age(CURRENT_DATE, u.birthday)) >= ?`);
    expect(sql).toContain(`(? >= ? OR date_part('year', age(CURRENT_DATE, u.birthday)) <= ?)`);
    expect(sql).toContain('>= ds.age_min');
    expect(sql).toContain(`(ds.age_max >= ? OR date_part('year', age(CURRENT_DATE, ?::date)) <= ds.age_max)`);
    expect(q.values).toEqual(expect.arrayContaining([22, 35, AGE_OPEN_ENDED, viewer.birthday]));
  });

  it('DIS-114, DIS-115: a traveller with an entitled passport plan is placed at the passport city', () => {
    expect(sql).toContain('LEFT JOIN passports pp ON pp.user_id = u.id');
    expect(sql).toContain('e.plan = ANY(?::text[])');
    expect(sql).toContain('COALESCE(pp.lat, u.lat)');
    expect(q.values).toContainEqual(['PLUS', 'GOLD']);
  });

  it('DIS-5: an extra condition is ANDed into the database query (Explore)', () => {
    const themed = candidatesQuery(input({ where: themeCondition(EXPLORE_THEMES.long_term, []) }));
    expect(flat(themed.sql)).toContain('pr.looking_for = ?');
    expect(themed.values).toContain('LONG_TERM');
    expect(sql).toContain('AND TRUE');
  });

  it('uses an OR longitude box when the radius wraps the antimeridian', () => {
    const wrap = candidatesQuery(
      input({ viewer: { ...viewer, lng: 179.9 }, filters: { maxDistanceKm: 160, ageMin: 18, ageMax: 80 } }),
    );
    expect(flat(wrap.sql)).toContain('(x.lng >= ?::float8 OR x.lng <= ?::float8)');
  });
});

describe('deckQuery', () => {
  const q = deckQuery(input());
  const sql = flat(q.sql);

  it('DIS-10, DIS-42, DIS-103: super likers, then capped boosted, then the liked share, then activity groups', () => {
    const order = sql.slice(sql.indexOf('ORDER BY CASE'));
    const positions = [
      order.indexOf('WHEN c.id = ANY(?::uuid[]) THEN 0'),
      order.indexOf('WHEN c.boosted AND c.boost_rank <= ? THEN 1'),
      order.indexOf('THEN 2'),
      order.indexOf(`interval '24 hours' THEN 3`),
      order.indexOf(`interval '7 days' THEN 4`),
      order.indexOf('ELSE 5'),
    ];
    positions.forEach((p) => expect(p).toBeGreaterThanOrEqual(0));
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(q.values).toEqual(expect.arrayContaining([['super-1'], ['liker-1'], 3, LIKED_YOU_FRONT_SHARE]));
  });

  it('DIS-10: super likers in their own order, then jittered distance, then user id', () => {
    expect(sql).toContain('array_position(?::uuid[], c.id) NULLS LAST');
    expect(sql).toMatch(/c\.distance_km \* \(1 - \?::float8 \+ \?::float8 \* .*md5/);
    expect(sql).toMatch(/c\.id LIMIT \?$/);
    expect(q.values).toContain(15);
  });

  it('DIS-11: the jitter is seeded by viewer and day', () => {
    expect(q.values).toEqual(expect.arrayContaining([viewer.id, '2026-03-15']));
    expect(deckQuery(input({ day: '2026-03-16' })).values).toContain('2026-03-16');
  });

  it('DIS-103: super likers are ranked apart from boosted members', () => {
    expect(sql).toContain('PARTITION BY (c.boosted AND c.id <> ALL(?::uuid[]))');
  });
});

describe('themeCondition', () => {
  it('DIS-131: no filter for an empty theme', () => {
    expect(themeCondition({}, []).sql).toBe('TRUE');
  });

  it('DIS-130: verified uses the PRO-131 badge', () => {
    expect(flat(themeCondition(EXPLORE_THEMES.verified, []).sql)).toContain('pr.verified_at IS NOT NULL');
  });

  it("DIS-130: shared interests overlap the viewer's interests", () => {
    const q = themeCondition(EXPLORE_THEMES.shared_interests, ['music']);
    expect(q.sql).toContain('pr.interests && ?::text[]');
    expect(q.values).toContainEqual(['music']);
  });

  it('DIS-130: pet lovers match the pets interest or a pets lifestyle', () => {
    const q = themeCondition(EXPLORE_THEMES.pet_lovers, []);
    expect(flat(q.sql)).toMatch(/\(pr\.interests && \?::text\[\] OR pr\.pets = ANY\(\?::text\[\]\)\)/);
  });

  it('a candidate without a profile row never matches a theme', () => {
    expect(themeCondition(EXPLORE_THEMES.foodies, []).sql).toMatch(/^COALESCE\(.*, false\)$/s);
  });
});

describe('topPicksQuery', () => {
  const q = topPicksQuery({
    viewer,
    filters: { maxDistanceKm: 25, ageMin: 22, ageMax: 35 },
    excludeIds: [],
    passportPlans: ['GOLD'],
    viewerInterests: ['music', 'travel'],
    viewerLookingFor: 'LONG_TERM',
    day: '2026-03-15',
    limit: 10,
  });
  const sql = flat(q.sql);

  it("DIS-121: scores exactly the deck's candidates", () => {
    expect(sql).toContain(
      flat(
        candidatesQuery({
          viewer,
          filters: { maxDistanceKm: 25, ageMin: 22, ageMax: 35 },
          excludeIds: [],
          passportPlans: ['GOLD'],
        }).sql,
      ),
    );
  });

  it('DIS-122: weighted score of completeness, verified, activity, shared interests and same goal', () => {
    expect(q.values).toEqual(expect.arrayContaining([0.25, 0.2, 0.1, 'LONG_TERM']));
    expect(sql).toContain('::float8 / 8');
    expect(sql).toContain('INTERSECT SELECT unnest(?::text[])');
    expect(sql).toContain('ORDER BY score DESC');
    expect(sql).toMatch(/LIMIT \?$/);
    expect(q.values).toContain(10);
  });

  it("DIS-122: shared interests divide by min(3, V's count), never by zero", () => {
    expect(q.values).toContain(2);
    const none = topPicksQuery({
      viewer,
      filters: { maxDistanceKm: 1, ageMin: 18, ageMax: 80 },
      excludeIds: [],
      passportPlans: [],
      viewerInterests: [],
      viewerLookingFor: null,
      day: 'd',
      limit: 10,
    });
    expect(flat(none.sql)).toContain('))::float8 / ?)');
    expect(none.values).toContain(1);
  });
});
