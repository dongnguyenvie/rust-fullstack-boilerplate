package biz

import (
	"context"
	"strings"

	"api/module/moderation/model"
)

// RemoveBanEntryStore is what removing an entry needs from storage.
type RemoveBanEntryStore interface {
	BanEntryByID(ctx context.Context, id string) (*model.BanEntry, error)
	DeleteBanEntry(ctx context.Context, id string) error
}

// RemoveBanEntry removes an entry by hand with a note (MOD-22).
type RemoveBanEntry struct {
	store RemoveBanEntryStore
	audit *Recorder
}

// NewRemoveBanEntry returns the use case.
func NewRemoveBanEntry(store RemoveBanEntryStore, d Deps) *RemoveBanEntry {
	return &RemoveBanEntry{store: store, audit: NewRecorder(d)}
}

// Run deletes the entry and audits it.
func (u *RemoveBanEntry) Run(ctx context.Context, actorID, id, note string) error {
	note = strings.TrimSpace(note)
	if len(note) < model.NoteMin {
		return model.ErrNoteRequired
	}
	e, err := u.store.BanEntryByID(ctx, id)
	if err != nil {
		return err
	}
	if e == nil {
		return model.ErrNotFound
	}
	if err := u.store.DeleteBanEntry(ctx, id); err != nil {
		return err
	}
	_ = u.audit.Record(ctx, model.AuditEntry{Actor: actorID, Action: model.AuditBanListRemove, Entity: model.AuditEntityBanEntry, EntityID: id,
		Before: map[string]any{"kind": e.Kind, "hashPrefix": hashPrefix(e.ValueHash), "reason": e.Reason, "userId": e.UserID, "actionId": e.ActionID},
		After:  map[string]any{"note": note}})
	return nil
}
