package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/safety/model"
)

// RaiseFlagStore is what raising a flag needs from storage.
type RaiseFlagStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	OpenFlag(ctx context.Context, userID string, typ enum.UserFlagType) (*model.UserFlag, error)
	CreateFlag(ctx context.Context, f *model.UserFlag) error
	SetFlagPriority(ctx context.Context, flagID string, p enum.ModerationPriority, at time.Time) error
}

// RaiseFlag creates a flag unless one of that type is open; an open one is raised to URGENT when
// asked (SAF-38). The flag and its flagged event commit together.
type RaiseFlag struct {
	store RaiseFlagStore
	d     Deps
}

// NewRaiseFlag returns the use case.
func NewRaiseFlag(store RaiseFlagStore, d Deps) *RaiseFlag { return &RaiseFlag{store: store, d: d} }

// Run reports whether a new flag was made.
func (u *RaiseFlag) Run(ctx context.Context, userID string, typ enum.UserFlagType, p enum.ModerationPriority, details map[string]any) (bool, error) {
	open, err := u.store.OpenFlag(ctx, userID, typ)
	if err != nil {
		return false, err
	}
	now := u.d.Clock.Now()
	if open != nil {
		if p == enum.ModerationPriorityUrgent && open.Priority != p {
			return false, u.store.SetFlagPriority(ctx, open.ID, p, now)
		}
		return false, nil
	}
	f := &model.UserFlag{ID: ids.New(), UserID: userID, Type: typ, Priority: p, CreatedAt: now, UpdatedAt: now}
	if details != nil {
		if f.Details, err = json.Marshal(details); err != nil {
			return false, err
		}
	}
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.CreateFlag(ctx, f); err != nil {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicFlagged, model.Flagged{FlagID: f.ID, UserID: userID, Type: typ})
	})
	if err != nil {
		return false, err
	}
	return true, nil
}

// Quietly raises the flag and logs a failure: the caller's own outcome does not depend on it.
func (u *RaiseFlag) Quietly(ctx context.Context, userID string, typ enum.UserFlagType, p enum.ModerationPriority, details map[string]any) {
	if _, err := u.Run(ctx, userID, typ, p, details); err != nil {
		u.d.Log.ErrorContext(ctx, "safety: raising a flag failed", "userId", userID, "type", typ, "err", err)
	}
}
