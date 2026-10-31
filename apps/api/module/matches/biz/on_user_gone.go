package biz

import (
	"context"

	"api/module/matches/model"
)

// OnUserGone is MAT-33 on users.deleted and users.purged: the member's matches end. It is
// idempotent (ENG-474).
type OnUserGone struct{ end *EndMatch }

// NewOnUserGone returns the listener.
func NewOnUserGone(store EndMatchStore, d Deps) *OnUserGone {
	return &OnUserGone{end: NewEndMatch(store, d)}
}

// Run ends every active match of the member.
func (u *OnUserGone) Run(ctx context.Context, e model.UserGoneEvent) error {
	if e.UserID == "" {
		return nil
	}
	_, err := u.end.EndAllFor(ctx, e.UserID, model.EndedDeleted, nil)
	return err
}
