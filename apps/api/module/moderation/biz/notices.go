package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// Notice is a warning or cleared-content notice the member has not acknowledged (MOD-33).
type Notice struct {
	ID        string
	Type      enum.ModerationActionType
	Field     *enum.ClearableField
	CreatedAt time.Time
}

// NoticesStore is what the notices need from storage.
type NoticesStore interface {
	// Notices are the member's unacknowledged WARN and CLEAR_CONTENT actions, oldest first.
	Notices(ctx context.Context, userID string) ([]model.Action, error)
}

// Notices lists the member's unacknowledged notices (MOD-33).
type Notices struct{ store NoticesStore }

// NewNotices returns the use case.
func NewNotices(store NoticesStore, _ Deps) *Notices { return &Notices{store: store} }

// Run lists them oldest first; never the reason or note (MOD-16).
func (u *Notices) Run(ctx context.Context, userID string) ([]Notice, error) {
	rows, err := u.store.Notices(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]Notice, len(rows))
	for i, r := range rows {
		out[i] = Notice{ID: r.ID, Type: r.Type, Field: r.Field, CreatedAt: r.CreatedAt}
	}
	return out, nil
}
