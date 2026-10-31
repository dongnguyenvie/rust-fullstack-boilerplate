package biz

import (
	"context"
	"encoding/json"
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

// AuditStore reads the append-only audit log (MOD-26: nothing here updates or deletes).
type AuditStore interface {
	// Query returns rows newest first (UUID v7: `id desc`), at most f.Limit.
	Query(ctx context.Context, f AuditFilter) ([]AuditRow, error)
}

// AuditEntry is one entry of the log as the console reads it.
type AuditEntry struct {
	ID           string          `json:"id"`
	ActorID      *string         `json:"actorId"`
	ActorEmail   *string         `json:"actorEmail"`
	Action       string          `json:"action" doc:"A value such as user.ban or permission_denied"`
	EntityType   string          `json:"entityType"`
	EntityID     *string         `json:"entityId"`
	TargetUserID *string         `json:"targetUserId"`
	Before       json.RawMessage `json:"before" type:"object" nullable:"true"`
	After        json.RawMessage `json:"after" type:"object" nullable:"true"`
	RequestID    *string         `json:"requestId"`
	CreatedAt    time.Time       `json:"createdAt"`
}

// AuditLog lists the audit log.
type AuditLog struct{ store AuditStore }

// NewAuditLog returns the audit list use case.
func NewAuditLog(store AuditStore) *AuditLog { return &AuditLog{store: store} }

type idCursor struct {
	ID string `json:"id"`
}

// List returns one page, newest first.
func (s *AuditLog) List(ctx context.Context, f AuditFilter, in paging.Input) (paging.Page[AuditEntry], error) {
	f.Limit = in.Size() + 1
	if in.After != "" {
		var c idCursor
		if err := paging.Decode(in.After, &c); err != nil {
			return paging.Page[AuditEntry]{}, err
		}
		f.AfterID = c.ID
	}
	rows, err := s.store.Query(ctx, f)
	if err != nil {
		return paging.Page[AuditEntry]{}, apperror.Internal(err)
	}
	entries := make([]AuditEntry, len(rows))
	for i, r := range rows {
		entries[i] = AuditEntry{
			ID: r.ID, ActorID: r.ActorID, ActorEmail: r.ActorEmail, Action: r.Action, EntityType: r.EntityType,
			EntityID: r.EntityID, TargetUserID: r.TargetUserID, Before: raw(r.Before), After: raw(r.After),
			RequestID: r.RequestID, CreatedAt: r.CreatedAt,
		}
	}
	page, err := paging.Build(entries, in, func(e AuditEntry) any { return idCursor{ID: e.ID} })
	if err != nil {
		return page, apperror.Internal(err)
	}
	return page, nil
}

func raw(s *string) json.RawMessage {
	if s == nil {
		return json.RawMessage("null")
	}
	return json.RawMessage(*s)
}
