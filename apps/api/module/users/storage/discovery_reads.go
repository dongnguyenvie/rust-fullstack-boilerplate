package storage

import (
	"context"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/lib/pq"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/users/port"
)

var _ port.DiscoveryReadStore = (*Store)(nil)

// DiscoveryMember implements port.DiscoveryReadStore.
func (s *Store) DiscoveryMember(ctx context.Context, id string) (*port.DiscoveryMember, error) {
	var rows []struct {
		Status       string
		Lat, Lng     *float64
		Gender       *string
		InterestedIn pq.StringArray `gorm:"type:text[]"`
		Birthday     *time.Time
		TimeZone     string
		PassportLat  *float64
		PassportLng  *float64
	}
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT u.status, u.lat, u.lng, u.gender, u.interested_in, u.birthday, u.time_zone,
			pp.lat AS passport_lat, pp.lng AS passport_lng
		FROM users u
		LEFT JOIN passports pp ON pp.user_id = u.id
		WHERE u.id = ?`, id).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	r := rows[0]
	return &port.DiscoveryMember{
		Status: r.Status, Lat: r.Lat, Lng: r.Lng, Gender: r.Gender, InterestedIn: r.InterestedIn,
		Birthday: r.Birthday, TimeZone: r.TimeZone, PassportLat: r.PassportLat, PassportLng: r.PassportLng,
	}, nil
}

// earthRadiusKm is the mean Earth radius for haversine; kmPerDegree is km per degree of latitude.
const (
	earthRadiusKm = 6371.0088
	kmPerDegree   = 111.32
)

// haversine is the great-circle distance in km from (?lat, ?lng) to the alias's lat / lng.
const haversine = `?::float8 * 2 * asin(least(1, sqrt(
  power(sin(radians(%[1]s.lat - ?::float8) / 2), 2) +
  cos(radians(?::float8)) * cos(radians(%[1]s.lat)) * power(sin(radians(%[1]s.lng - ?::float8) / 2), 2))))`

// DiscoveryCandidates implements port.DiscoveryReadStore: rows come nearest first (or by the
// blurred nearest distance with q.Blur), so a caller reads only as many as it ranks (DIS-2..5,
// DIS-10, DIS-114). A scan has two branches so each can use its lat / lng index: the home in the
// bounding box, or the passport city in it with the home outside (no member twice); haversine
// trims the box to the radius. A list of ids is read by key.
func (s *Store) DiscoveryCandidates(ctx context.Context, q port.DiscoveryCandidateQuery) ([]port.DiscoveryCandidate, error) {
	order, args := scanOrder(q.Blur)
	var branches []string
	add := func(area string, areaArgs ...any) {
		sql, a := candidateBranch(q, area, areaArgs)
		branches, args = append(branches, sql), append(args, a...)
	}
	if q.Only != nil {
		add(`u.id = ANY(?::uuid[])`, arrayOf(q.Only))
	} else {
		b := boxAround(q.Lat, q.Lng, float64(q.MaxDistanceKm))
		add(b.in("u"), b.args()...)
		add(`u.id IN (SELECT p.user_id FROM passports p WHERE `+b.in("p")+`) AND NOT COALESCE(`+b.in("u")+`, false)`,
			append(b.args(), b.args()...)...)
	}
	sql := `
    SELECT o.id, o.home_km, o.passport_km, o.nearest_km, o.order_km, o.active_at
    FROM (
      SELECT c.*, ` + order + ` AS order_km
      FROM (` + strings.Join(branches, `
        UNION ALL`) + `
      ) c
      WHERE c.nearest_km <= ? AND c.active_at >= ?`
	args = append(args, q.MaxDistanceKm, q.ActiveFrom)
	if !q.ActiveBefore.IsZero() {
		sql += ` AND c.active_at < ?`
		args = append(args, q.ActiveBefore)
	}
	sql += `
    ) o`
	if q.After != nil {
		sql += `
    WHERE (o.order_km, o.id) > (?::float8, ?::uuid)`
		args = append(args, q.After.OrderKm, q.After.ID)
	}
	sql += `
    ORDER BY o.order_km, o.id`
	if q.Limit > 0 {
		sql += ` LIMIT ?`
		args = append(args, q.Limit)
	}
	var rows []port.DiscoveryCandidate
	err := dbtx.Conn(ctx, s.db).Raw(sql, args...).Scan(&rows).Error
	return rows, err
}

// scanOrder is the order key of a scan over alias c and its arguments: nearest_km, or with blur
// nearest_km × (Low + Jitter × u), u from md5(Seed || id) as port.DiscoveryBlur defines it. Each
// float8 step rounds once, as the caller's Go does.
func scanOrder(blur *port.DiscoveryBlur) (string, []any) {
	if blur == nil {
		return `c.nearest_km`, nil
	}
	u := `(('x' || substr(md5(?::text || c.id::text), 1, 8))::bit(32)::bigint::float8 / 4294967296::float8)`
	return `c.nearest_km * (?::float8 + ?::float8 * ` + u + `)`, []any{blur.Low, blur.Jitter, blur.Seed}
}

// candidateBranch is the account side of a scan over the members area selects: ACTIVE, onboarded,
// not the viewer or excluded, genders both ways, the candidate's age in the viewer's range.
func candidateBranch(q port.DiscoveryCandidateQuery, area string, areaArgs []any) (string, []any) {
	home, pass := fmt.Sprintf(haversine, "u"), fmt.Sprintf(haversine, "pp")
	sql := `
      SELECT u.id, ` + home + ` AS home_km,
        CASE WHEN pp.user_id IS NULL THEN NULL ELSE ` + pass + ` END AS passport_km,
        least(` + home + `, COALESCE(` + pass + `, 'Infinity'::float8)) AS nearest_km,
        COALESCE(u.last_active_at, u.location_updated_at, u.updated_at) AS active_at
      FROM users u
      LEFT JOIN passports pp ON pp.user_id = u.id
      WHERE u.status = ?
        AND u.deleted_at IS NULL
        AND u.onboarding_completed_at IS NOT NULL
        AND u.id <> ?::uuid
        AND u.id <> ALL(?::uuid[])
        AND ` + area + `
        AND u.gender = ANY(?::text[])
        AND ?::text = ANY(u.interested_in)
        AND date_part('year', age(CURRENT_DATE, u.birthday)) >= ?
        AND (?::int >= ? OR date_part('year', age(CURRENT_DATE, u.birthday)) <= ?)`
	var args []any
	for range 4 {
		args = append(args, earthRadiusKm, q.Lat, q.Lat, q.Lng)
	}
	args = append(args, string(enum.MemberStatusActive), q.ViewerID, arrayOf(q.Exclude))
	args = append(args, areaArgs...)
	args = append(args, arrayOf(q.InterestedIn), q.ViewerGender, q.AgeMin, q.AgeMax, q.AgeOpenEnded, q.AgeMax)
	return sql, args
}

// ListedAmong implements port.DiscoveryReadStore.
func (s *Store) ListedAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	var found []string
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT id FROM users WHERE id = ANY(?::uuid[]) AND status = ? AND deleted_at IS NULL`,
		arrayOf(ids), string(enum.MemberStatusActive)).Scan(&found).Error
	out := make(map[string]bool, len(found))
	for _, id := range found {
		out[id] = true
	}
	return out, err
}

// RecentlyActive implements port.DiscoveryReadStore.
func (s *Store) RecentlyActive(ctx context.Context, since time.Time, after string, limit int) ([]string, error) {
	q := dbtx.Conn(ctx, s.db).Table("users").Select("id").
		Where("status = ? AND deleted_at IS NULL AND onboarding_completed_at IS NOT NULL AND lat IS NOT NULL AND last_active_at >= ?",
			string(enum.MemberStatusActive), since)
	if after != "" {
		q = q.Where("id > ?", after)
	}
	var out []string
	err := q.Order("id asc").Limit(limit).Scan(&out).Error
	return out, err
}

// box is a latitude / longitude box that contains every point within km of the centre.
type box struct {
	latMin, latMax, lngMin, lngMax float64
	wraps                          bool
}

func boxAround(lat, lng, km float64) box {
	dLat := km / kmPerDegree
	latMin, latMax := math.Max(-90, lat-dLat), math.Min(90, lat+dLat)
	// Near the poles every longitude is in reach.
	worst := math.Min(89.9, math.Max(math.Abs(latMin), math.Abs(latMax)))
	dLng := km / (kmPerDegree * math.Cos(worst*math.Pi/180))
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

// in is the box as a condition on alias; its arguments are args().
func (b box) in(alias string) string {
	cond := alias + ".lat BETWEEN ?::float8 AND ?::float8 AND "
	if b.wraps {
		return cond + "(" + alias + ".lng >= ?::float8 OR " + alias + ".lng <= ?::float8)"
	}
	return cond + alias + ".lng BETWEEN ?::float8 AND ?::float8"
}

func (b box) args() []any { return []any{b.latMin, b.latMax, b.lngMin, b.lngMax} }

// arrayOf is one Postgres array parameter; never NULL (pq turns a nil slice into NULL, and
// `<> ALL(NULL)` matches nothing).
func arrayOf(v []string) pq.StringArray {
	if v == nil {
		return pq.StringArray{}
	}
	return v
}
