// Package audit appends admin audit log rows (admin_audit_events): who changed what through an
// admin surface. States are redacted by the caller before Write. Implementations: postgres/
// (the table), memory/ (tests, OpenAPI dump).
package audit

import (
	"context"
	"time"
)

// Event is one audit row.
type Event struct {
	ID string
	// ActorID is the admin account; empty for system events.
	ActorID      string
	Action       string
	EntityType   string
	EntityID     string
	TargetUserID string
	RequestID    string
	BeforeState  any
	AfterState   any
	// ActorIP and UserAgent are hashed by the writer, never stored raw.
	ActorIP   string
	UserAgent string
	CreatedAt time.Time
}

// Writer appends events.
type Writer interface {
	Write(ctx context.Context, e Event) error
}
