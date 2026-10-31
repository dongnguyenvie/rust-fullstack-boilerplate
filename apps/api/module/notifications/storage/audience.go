package storage

import (
	"context"
	"fmt"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/notifications/model"
)

// audienceWhere is MKT-9 + MKT-8 as SQL over `users u`: the eligibility filter of a segment, used
// for the audience count and by the dispatch. Timestamps compare in UTC.
func audienceWhere(segment enum.CampaignSegment) (string, []any) {
	base := `u.deleted_at IS NULL AND u.is_active AND NOT u.is_demo
		AND u.status IN ('ONBOARDING','ACTIVE','PAUSED','HIDDEN')
		AND u.email NOT LIKE '%.invalid'
		AND EXISTS (SELECT 1 FROM marketing_consents mc WHERE mc.user_id = u.id AND mc.opt_in)
		AND NOT EXISTS (SELECT 1 FROM email_suppressions s
			WHERE s.email_hash = encode(sha256(convert_to(lower(btrim(u.email)), 'UTF8')), 'hex'))`
	switch segment {
	case enum.CampaignSegmentInactive14Days, enum.CampaignSegmentInactive30Days:
		days := 14
		if segment == enum.CampaignSegmentInactive30Days {
			days = 30
		}
		return base + ` AND u.status <> 'ONBOARDING' AND u.onboarding_completed_at IS NOT NULL
			AND COALESCE(u.last_active_at, u.onboarding_completed_at) < now() - make_interval(days => ?::int)`, []any{days}
	case enum.CampaignSegmentNoPhotos:
		return base + ` AND u.status = 'ONBOARDING'
			AND u.created_at < now() - make_interval(hours => ?::int)
			AND (SELECT count(*) FROM photos p WHERE p.user_id = u.id AND p.deleted_at IS NULL) < ?`,
			[]any{model.NoPhotosAfterHours, model.MinPhotos}
	}
	return base, nil
}

// AudienceCount is the eligible audience of a segment right now, before the frequency cap.
func (s *Store) AudienceCount(ctx context.Context, segment enum.CampaignSegment) (int, error) {
	where, args := audienceWhere(segment)
	var n int64
	err := dbtx.Conn(ctx, s.db).Raw(fmt.Sprintf("SELECT count(*)::bigint FROM users u WHERE %s", where), args...).Scan(&n).Error
	return int(n), err
}

// AudienceBatch returns eligible members with an id above afterID, in id order.
func (s *Store) AudienceBatch(ctx context.Context, segment enum.CampaignSegment, afterID string, limit int) ([]model.Recipient, error) {
	where, args := audienceWhere(segment)
	q := fmt.Sprintf("SELECT u.id::text AS id, u.locale FROM users u WHERE %s", where)
	if afterID != "" {
		q += " AND u.id > ?::uuid"
		args = append(args, afterID)
	}
	q += " ORDER BY u.id LIMIT ?"
	args = append(args, limit)
	var out []model.Recipient
	err := dbtx.Conn(ctx, s.db).Raw(q, args...).Scan(&out).Error
	return out, err
}
