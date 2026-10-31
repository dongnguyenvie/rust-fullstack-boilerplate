package biz

import (
	"context"
	"strings"

	"api/module/moderation/model"
)

// BanQuery is the identity of a sign-in the ban list is asked about (ACC-71): the canonical email,
// the `google:<sub>` / `apple:<sub>` subject and the E.164 phone; empty values are skipped.
type BanQuery struct {
	Email   string
	Subject string
	Phone   string
}

// BanHit is the listed entry behind a hit; the appeal offer reads its member and action (MOD-81).
type BanHit struct {
	ID       string
	UserID   *string
	ActionID *string
	Reason   string
}

// FindBanStore is what the ban-list lookup needs from storage.
type FindBanStore interface {
	// FindBanEntry is the oldest entry matching any hash, nil when none.
	FindBanEntry(ctx context.Context, hashes []string) (*model.BanEntry, error)
}

// FindBan answers a sign-in from the ban list (ACC-70..73), for auth and the appeal offer.
type FindBan struct {
	store FindBanStore
	d     Deps
}

// NewFindBan returns the use case.
func NewFindBan(store FindBanStore, d Deps) *FindBan { return &FindBan{store: store, d: d} }

// Run is the oldest listed entry matching any identity, nil when none.
func (u *FindBan) Run(ctx context.Context, q BanQuery) (*BanHit, error) {
	var hashes []string
	if q.Email != "" {
		hashes = append(hashes, banHash(u.d, canonicalEmail(q.Email)))
	}
	if q.Subject != "" {
		hashes = append(hashes, banHash(u.d, q.Subject))
	}
	if q.Phone != "" {
		hashes = append(hashes, banHash(u.d, strings.TrimSpace(q.Phone)))
	}
	if len(hashes) == 0 {
		return nil, nil
	}
	e, err := u.store.FindBanEntry(ctx, hashes)
	if err != nil || e == nil {
		return nil, err
	}
	return &BanHit{ID: e.ID, UserID: e.UserID, ActionID: e.ActionID, Reason: e.Reason}, nil
}
