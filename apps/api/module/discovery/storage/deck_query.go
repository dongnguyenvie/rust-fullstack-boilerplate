package storage

import (
	"database/sql/driver"
	"math"
	"strings"

	"api/internal/enum"
	"api/module/discovery/biz"
	"api/module/discovery/model"
	"api/module/discovery/port"
)

// pgArray passes a Go slice as one Postgres array parameter (GORM would expand a plain slice into
// a list); cast it in SQL (`?::uuid[]`, `?::text[]`).
type pgArray []string

// Value implements driver.Valuer: an array literal with every element quoted.
func (a pgArray) Value() (driver.Value, error) {
	var b strings.Builder
	b.WriteByte('{')
	for i, s := range a {
		if i > 0 {
			b.WriteByte(',')
		}
		b.WriteByte('"')
		b.WriteString(strings.NewReplacer(`\`, `\\`, `"`, `\"`).Replace(s))
		b.WriteByte('"')
	}
	b.WriteByte('}')
	return b.String(), nil
}

// query builds SQL text and its positional arguments in order.
type query struct {
	b    strings.Builder
	args []any
}

func (q *query) add(sql string, args ...any) *query {
	q.b.WriteString(sql)
	q.args = append(q.args, args...)
	return q
}

func (q *query) addQuery(o *query) *query { return q.add(o.b.String(), o.args...) }

func (q *query) String() string { return q.b.String() }

// box is a latitude/longitude box that contains every point within km of the centre.
type box struct {
	latMin, latMax, lngMin, lngMax float64
	wraps                          bool
}

func boundingBox(lat, lng, km float64) box {
	dLat := km / model.KmPerDegree
	latMin, latMax := math.Max(-90, lat-dLat), math.Min(90, lat+dLat)
	// Near the poles every longitude is in reach.
	worst := math.Min(89.9, math.Max(math.Abs(latMin), math.Abs(latMax)))
	dLng := km / (model.KmPerDegree * math.Cos(worst*math.Pi/180))
	if dLng >= 180 {
		return box{latMin: latMin, latMax: latMax, lngMin: -180, lngMax: 180}
	}
	lngMin, lngMax := lng-dLng, lng+dLng
	wraps := lngMin < -180 || lngMax > 180
	if lngMin < -180 {
		lngMin += 360
	}
	if lngMax > 180 {
		lngMax -= 360
	}
	return box{latMin: latMin, latMax: latMax, lngMin: lngMin, lngMax: lngMax, wraps: wraps}
}

func (b box) in(alias string) *query {
	q := &query{}
	q.add(alias+".lat BETWEEN ?::float8 AND ?::float8 AND ", b.latMin, b.latMax)
	if b.wraps {
		q.add("("+alias+".lng >= ?::float8 OR "+alias+".lng <= ?::float8)", b.lngMin, b.lngMax)
	} else {
		q.add(alias+".lng BETWEEN ?::float8 AND ?::float8", b.lngMin, b.lngMax)
	}
	return q
}

// verifiedBadge is PRO-131: the badge holds only while the main approved photo is one the selfie
// verified.
const verifiedBadge = `(pr.verified_at IS NOT NULL AND (
  SELECT vp.id::text FROM photos vp
  WHERE vp.user_id = pr.user_id AND vp.deleted_at IS NULL AND vp.moderation_status = 'APPROVED'
  ORDER BY vp.position LIMIT 1
) = ANY(pr.verified_photo_ids))`

// themeCondition is DIS-131: an Explore theme as a condition on the candidate (u, pr).
func themeCondition(theme *model.ExploreTheme, viewerInterests []string) *query {
	q := &query{}
	if theme == nil {
		return q.add("TRUE")
	}
	var conds []*query
	if theme.LookingFor != "" {
		conds = append(conds, (&query{}).add("pr.looking_for = ?", string(theme.LookingFor)))
	}
	if theme.Verified {
		conds = append(conds, (&query{}).add(verifiedBadge))
	}
	if theme.SharedInterests {
		conds = append(conds, (&query{}).add("pr.interests && ?::text[]", pgArray(viewerInterests)))
	}
	var anyOf []*query
	if len(theme.InterestsAny) > 0 {
		anyOf = append(anyOf, (&query{}).add("pr.interests && ?::text[]", pgArray(theme.InterestsAny)))
	}
	if len(theme.PetsAny) > 0 {
		pets := make([]string, len(theme.PetsAny))
		for i, p := range theme.PetsAny {
			pets[i] = string(p)
		}
		anyOf = append(anyOf, (&query{}).add("pr.pets = ANY(?::text[])", pgArray(pets)))
	}
	if len(anyOf) > 0 {
		c := (&query{}).add("(")
		for i, a := range anyOf {
			if i > 0 {
				c.add(" OR ")
			}
			c.addQuery(a)
		}
		conds = append(conds, c.add(")"))
	}
	if len(conds) == 0 {
		return q.add("TRUE")
	}
	// A candidate without a profile row never matches a theme: COALESCE turns the NULLs into false.
	q.add("COALESCE(")
	for i, c := range conds {
		if i > 0 {
			q.add(" AND ")
		}
		q.addQuery(c)
	}
	return q.add(", false)")
}

// candidates is every candidate of the viewer for one rung (DIS-2..5): one row per member with id,
// distance_km, active_at and boosted. The bounding box uses the users(lat, lng) and
// passports(lat, lng) indexes (a passporting candidate is at their passport city, DIS-114),
// haversine trims the box to the true radius, and both sides' filters apply.
func candidates(in biz.CandidateQuery) *query {
	v, f := in.Viewer, in.Filters
	b := boundingBox(v.Lat, v.Lng, float64(f.MaxDistanceKm))
	statuses := pgArray{string(enum.EntitlementStatusActive), string(enum.EntitlementStatusGrace)}
	q := &query{}
	q.add(`
    SELECT c.id, c.distance_km, c.active_at, c.boosted
    FROM (
      SELECT
        u.id,
        ?::float8 * 2 * asin(least(1, sqrt(
          power(sin(radians(COALESCE(pp.lat, u.lat) - ?::float8) / 2), 2) +
          cos(radians(?::float8)) * cos(radians(COALESCE(pp.lat, u.lat))) *
          power(sin(radians(COALESCE(pp.lng, u.lng) - ?::float8) / 2), 2)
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
          AND e.status = ANY(?::text[])
          AND e.expires_at > now()
          AND e.plan = ANY(?::text[])
      )
      WHERE u.status = 'ACTIVE'
        AND u.deleted_at IS NULL
        AND u.onboarding_completed_at IS NOT NULL
        AND u.id <> ?::uuid
        AND u.id <> ALL(?::uuid[])
        AND u.id IN (
          SELECT x.id FROM users x WHERE `,
		model.EarthRadiusKm, v.Lat, v.Lat, v.Lng, statuses, pgArray(in.PassportPlans), v.ID, pgArray(in.ExcludeIDs))
	q.addQuery(b.in("x"))
	q.add(`
          UNION ALL
          SELECT p.user_id FROM passports p WHERE `)
	q.addQuery(b.in("p"))
	q.add(`
        )
        AND u.gender = ANY(?::text[])
        AND ?::text = ANY(u.interested_in)
        AND date_part('year', age(CURRENT_DATE, u.birthday)) >= ?
        AND (?::int >= ? OR date_part('year', age(CURRENT_DATE, u.birthday)) <= ?)
        AND date_part('year', age(CURRENT_DATE, ?::date)) >= ds.age_min
        AND (ds.age_max >= ? OR date_part('year', age(CURRENT_DATE, ?::date)) <= ds.age_max)
        AND (
          SELECT count(*) FROM photos p
          WHERE p.user_id = u.id AND p.deleted_at IS NULL AND p.moderation_status = 'APPROVED'
        ) >= ?
        AND `,
		pgArray(v.InterestedIn), v.Gender, f.AgeMin, f.AgeMax, model.AgeOpenEnded, f.AgeMax,
		v.Birthday, model.AgeOpenEnded, v.Birthday, minApprovedPhotos)
	q.addQuery(themeCondition(in.Theme, in.ViewerInterests))
	q.add(`
    ) c
    WHERE c.distance_km <= ?
      AND c.distance_km <= c.their_max_km
      AND c.active_at >= now() - make_interval(days => ?)`, f.MaxDistanceKm, model.ActiveWithinDays)
	return q
}

// dayJitter is a deterministic 0..1 per (viewer, day, salt, candidate c.id): the same order all
// day, a different one the next day.
func dayJitter(viewerID, day, salt string) *query {
	return (&query{}).add(
		`((('x' || substr(md5(?::text || ?::text || ?::text || c.id::text), 1, 8))::bit(32)::bigint)::float8 / 4294967296.0)`,
		viewerID, day, salt)
}

// deckQuery is DIS-2..5, DIS-10 over candidates. Order: members who super liked the viewer
// (newest first), then up to BoostedCap members with a running Boost (DIS-103), then a share of
// the members who liked the viewer, then by how recently active (24 h / 7 d / 30 d), then by
// distance blurred with a per-viewer, per-day jitter.
func deckQuery(in biz.DeckQuery) *query {
	jitter := func(salt string) *query { return dayJitter(in.Viewer.ID, in.Day, salt) }
	superLiked, liked := pgArray(in.SuperLikedYouIDs), pgArray(in.LikedYouIDs)
	q := &query{}
	q.add(`
    SELECT c.id, c.distance_km, c.boosted, c.boost_rank::int AS boost_rank
    FROM (
    SELECT c.*, row_number() OVER (
      PARTITION BY (c.boosted AND c.id <> ALL(?::uuid[])) ORDER BY `, superLiked)
	q.addQuery(jitter("boost"))
	q.add(`
    ) AS boost_rank
    FROM (`)
	q.addQuery(candidates(in.CandidateQuery))
	q.add(`) c
    ) c
    ORDER BY
      CASE
        WHEN c.id = ANY(?::uuid[]) THEN 0
        WHEN c.boosted AND c.boost_rank <= ? THEN 1
        WHEN c.id = ANY(?::uuid[]) AND `, superLiked, in.BoostedCap, liked)
	q.addQuery(jitter("liked"))
	q.add(` < ?::float8 THEN 2
        WHEN c.active_at >= now() - interval '24 hours' THEN 3
        WHEN c.active_at >= now() - interval '7 days' THEN 4
        ELSE 5
      END,
      CASE WHEN c.boosted AND c.boost_rank <= ? THEN c.boost_rank END NULLS LAST,
      array_position(?::uuid[], c.id) NULLS LAST,
      c.distance_km * (1 - ?::float8 + ?::float8 * `,
		model.LikedYouFrontShare, in.BoostedCap, superLiked, model.DistanceJitter/2, model.DistanceJitter)
	q.addQuery(jitter("dist"))
	q.add(`),
      c.id
    LIMIT ?`, in.Limit)
	return q
}

// topPicksQuery is DIS-121, DIS-122: the viewer's candidates at rung 0, best score first.
func topPicksQuery(in biz.TopPicksQuery) *query {
	interests := pgArray(in.ViewerInterests)
	sharedBase := max(1, min(3, len(in.ViewerInterests)))
	var lookingFor any
	if in.ViewerLookingFor != nil {
		lookingFor = *in.ViewerLookingFor
	}
	q := &query{}
	q.add(`
    SELECT c.id, (
      ?::float8 * ((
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
        ) >= ?)::int
      )::float8 / 8) +
      ?::float8 * COALESCE(`+verifiedBadge+`, false)::int +
      ?::float8 * CASE
        WHEN c.active_at >= now() - interval '24 hours' THEN 1
        WHEN c.active_at >= now() - interval '7 days' THEN 0.6
        ELSE 0.2 END +
      ?::float8 * least(1, cardinality(ARRAY(
        SELECT unnest(pr.interests) INTERSECT SELECT unnest(?::text[])
      ))::float8 / ?) +
      ?::float8 * COALESCE(pr.looking_for = ?::text, false)::int
    ) AS score
    FROM (`,
		model.WeightCompleteness, model.TopPickCompletePhotos, model.WeightVerified, model.WeightActivity,
		model.WeightSharedInterests, interests, sharedBase, model.WeightLookingFor, lookingFor)
	q.addQuery(candidates(in.CandidateQuery))
	q.add(`) c
    JOIN profiles pr ON pr.user_id = c.id
    ORDER BY score DESC, `)
	q.addQuery(dayJitter(in.Viewer.ID, in.Day, "picks"))
	q.add(`, c.id
    LIMIT ?`, in.Limit)
	return q
}

const minApprovedPhotos = port.MinApprovedPhotos
