package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/admin/biz"
	"api/module/admin/model"
)

type auditRow struct {
	model.AuditEvent
	ActorEmail *string
}

// Query returns the audit log rows newest first.
func (s *Store) Query(ctx context.Context, f biz.AuditFilter) ([]biz.AuditRow, error) {
	q := dbtx.Conn(ctx, s.db).Table("admin_audit_events AS e").
		Select("e.*, a.email AS actor_email").
		Joins("LEFT JOIN admin_accounts a ON a.id = e.actor_id")
	if f.ActorID != "" {
		q = q.Where("e.actor_id = ?", f.ActorID)
	}
	if f.TargetUserID != "" {
		q = q.Where("e.target_user_id = ?", f.TargetUserID)
	}
	if f.Action != "" {
		q = q.Where("e.action = ?", f.Action)
	}
	if f.From != nil {
		q = q.Where("e.created_at >= ?", *f.From)
	}
	if f.To != nil {
		q = q.Where("e.created_at <= ?", *f.To)
	}
	if f.AfterID != "" {
		q = q.Where("e.id < ?", f.AfterID)
	}
	var rows []auditRow
	// UUID v7: `id desc` is newest first and doubles as the keyset.
	if err := q.Order("e.id desc").Limit(f.Limit).Scan(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]biz.AuditRow, len(rows))
	for i, r := range rows {
		out[i] = biz.AuditRow{
			ID: r.ID, ActorID: r.ActorID, ActorEmail: r.ActorEmail, Action: r.Action, EntityType: r.EntityType,
			EntityID: r.EntityID, TargetUserID: r.TargetUserID, Before: r.BeforeState, After: r.AfterState,
			RequestID: r.RequestID, CreatedAt: r.CreatedAt,
		}
	}
	return out, nil
}
