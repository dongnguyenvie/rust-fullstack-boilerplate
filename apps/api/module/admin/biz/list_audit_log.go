package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/paging"
)

// AuditFilter narrows the audit log.
type AuditFilter struct {
	ActorID      string
	TargetUserID string
	Action       string
	From         *time.Time
	To           *time.Time
	// AfterID is the keyset: rows with a smaller (older) id.
	AfterID string
	Limit   int
}

// AuditRow is a log row with the actor's email.
type AuditRow struct {
	ID           string
	ActorID      *string
	ActorEmail   *string
	Action       string
	EntityType   string
	EntityID     *string
	TargetUserID *string
	Before       *string
	After        *string
	RequestID    *string
	CreatedAt    time.Time
}

// ListAuditLogStore reads the append-only audit log (MOD-26: nothing here updates or deletes).
type ListAuditLogStore interface {
	// Query returns rows newest first (UUID v7: `id desc`), at most f.Limit.
	Query(ctx context.Context, f AuditFilter) ([]AuditRow, error)
}

// ListAuditLog lists the audit log (`audit:read`).
type ListAuditLog struct{ store ListAuditLogStore }

// NewListAuditLog returns the use case.
func NewListAuditLog(store ListAuditLogStore, _ Deps) *ListAuditLog {
	return &ListAuditLog{store: store}
}

type auditCursor struct{ ID string }

// Run returns one page, newest first.
func (u *ListAuditLog) Run(ctx context.Context, f AuditFilter, in paging.Input) (paging.Page[AuditRow], error) {
	f.Limit = in.Size() + 1
	if in.After != "" {
		var c auditCursor
		if err := paging.Decode(in.After, &c); err != nil {
			return paging.Page[AuditRow]{}, err
		}
		f.AfterID = c.ID
	}
	rows, err := u.store.Query(ctx, f)
	if err != nil {
		return paging.Page[AuditRow]{}, apperror.Internal(err)
	}
	page, err := paging.Build(rows, in, func(r AuditRow) any { return auditCursor{ID: r.ID} })
	if err != nil {
		return page, apperror.Internal(err)
	}
	return page, nil
}
