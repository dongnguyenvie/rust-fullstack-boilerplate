package biz

import (
	"context"
	"time"

	"api/common/paging"
	"api/module/moderation/model"
)

// BanEntry is a ban-list entry as the console shows it (MOD-21): never the value, only a prefix.
type BanEntry struct {
	ID         string
	Kind       string
	HashPrefix string
	Reason     string
	UserID     *string
	ActorID    *string
	ActorEmail *string
	ActionID   *string
	CreatedAt  time.Time
}

func banEntryOf(e model.BanEntry, emails map[string]string) BanEntry {
	out := BanEntry{ID: e.ID, Kind: e.Kind, HashPrefix: hashPrefix(e.ValueHash), Reason: e.Reason, UserID: e.UserID, ActorID: e.ActorID, ActionID: e.ActionID, CreatedAt: e.CreatedAt}
	if e.ActorID != nil {
		if email, ok := emails[*e.ActorID]; ok {
			out.ActorEmail = &email
		}
	}
	return out
}

// BanEntriesStore is what the ban-list page needs from storage.
type BanEntriesStore interface {
	// BanEntries are the entries newest first, after the keyset (after, afterID) when after is set.
	BanEntries(ctx context.Context, after *time.Time, afterID string, limit int) ([]model.BanEntry, error)
}

type banCursor struct {
	At time.Time
	ID string
}

// BanEntries lists the ban list newest first (MOD-21).
type BanEntries struct {
	store BanEntriesStore
	d     Deps
}

// NewBanEntries returns the use case.
func NewBanEntries(store BanEntriesStore, d Deps) *BanEntries { return &BanEntries{store: store, d: d} }

// Run is one page.
func (u *BanEntries) Run(ctx context.Context, in paging.Input) (paging.Page[BanEntry], error) {
	var after *time.Time
	var afterID string
	if in.After != "" {
		var c banCursor
		if err := paging.Decode(in.After, &c); err != nil {
			return paging.Page[BanEntry]{}, err
		}
		after, afterID = &c.At, c.ID
	}
	rows, err := u.store.BanEntries(ctx, after, afterID, in.Size()+1)
	if err != nil {
		return paging.Page[BanEntry]{}, err
	}
	actors := make([]string, 0, len(rows))
	for _, r := range rows {
		if r.ActorID != nil {
			actors = append(actors, *r.ActorID)
		}
	}
	emails, err := u.d.Staff.StaffEmails(ctx, actors)
	if err != nil {
		return paging.Page[BanEntry]{}, err
	}
	items := make([]BanEntry, len(rows))
	for i, r := range rows {
		items[i] = banEntryOf(r, emails)
	}
	return paging.Build(items, in, func(e BanEntry) any { return banCursor{At: e.CreatedAt, ID: e.ID} })
}
