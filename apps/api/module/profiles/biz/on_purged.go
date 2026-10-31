package biz

import (
	"context"

	"api/module/profiles/model"
)

// OnPurgedStore is what the purge listener needs from storage.
type OnPurgedStore interface {
	// PurgeMember removes the member's profile, prompts, settings and connected accounts.
	PurgeMember(ctx context.Context, userID string) error
}

// OnPurged is ACC-61: the purge removes the member's profile, prompts, settings and Spotify.
type OnPurged struct{ store OnPurgedStore }

// NewOnPurged returns the listener.
func NewOnPurged(store OnPurgedStore, _ Deps) *OnPurged { return &OnPurged{store: store} }

// Run removes the member's profile data.
func (u *OnPurged) Run(ctx context.Context, ev model.UserLifecycle) error {
	if ev.UserID == "" {
		return nil
	}
	return u.store.PurgeMember(ctx, ev.UserID)
}
