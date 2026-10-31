package storage

import (
	"context"

	"api/common/dbtx"
	"api/common/ids"
	"api/module/users/biz"
	"api/module/users/port"
)

var _ biz.NotificationsReadsStore = (*Store)(nil)

// MailMembers implements biz.NotificationsReadsStore.
func (s *Store) MailMembers(ctx context.Context, userIDs []string) ([]port.MailMember, error) {
	valid := make([]string, 0, len(userIDs))
	for _, id := range userIDs {
		if ids.Valid(id) {
			valid = append(valid, id)
		}
	}
	if len(valid) == 0 {
		return nil, nil
	}
	var rows []port.MailMember
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT id::text AS id, email, first_name, locale, status, deleted_at, is_active, is_demo
		FROM users WHERE id IN ?`, valid).Scan(&rows).Error
	return rows, err
}

// MailMemberIDByEmail implements biz.NotificationsReadsStore.
func (s *Store) MailMemberIDByEmail(ctx context.Context, email string) (string, bool, error) {
	var id []string
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT id::text FROM users WHERE lower(email) = lower(?) LIMIT 1`, email).Scan(&id).Error
	if err != nil || len(id) == 0 {
		return "", false, err
	}
	return id[0], true, nil
}

// MailAudience implements biz.NotificationsReadsStore: MKT-9 over the users row, the segment's
// activity window included; consent, suppression and photos are the notifications module's.
func (s *Store) MailAudience(ctx context.Context, q port.MailAudienceQuery, afterID string, limit int) ([]port.MailAudienceMember, error) {
	where := `deleted_at IS NULL AND is_active AND NOT is_demo
		AND status IN ('ONBOARDING','ACTIVE','PAUSED','HIDDEN')
		AND email NOT LIKE '%.invalid'`
	var args []any
	if q.InactiveBefore != nil {
		where += ` AND status <> 'ONBOARDING' AND onboarding_completed_at IS NOT NULL
			AND COALESCE(last_active_at, onboarding_completed_at) < ?`
		args = append(args, *q.InactiveBefore)
	}
	if q.OnboardingCreatedBefore != nil {
		where += ` AND status = 'ONBOARDING' AND created_at < ?`
		args = append(args, *q.OnboardingCreatedBefore)
	}
	if afterID != "" {
		where += ` AND id > ?::uuid`
		args = append(args, afterID)
	}
	args = append(args, limit)
	var out []port.MailAudienceMember
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT id::text AS id, email, locale FROM users WHERE `+where+` ORDER BY id LIMIT ?`, args...).Scan(&out).Error
	return out, err
}
