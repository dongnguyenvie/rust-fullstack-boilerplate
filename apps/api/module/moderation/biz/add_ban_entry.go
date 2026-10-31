package biz

import (
	"context"
	"strings"

	"api/common/ids"
	"api/module/moderation/model"
)

// AddBanEntryInput adds a value by hand (MOD-23).
type AddBanEntryInput struct {
	Kind   string
	Value  string
	Reason string
	Note   string
}

// AddBanEntryStore is what listing a value by hand needs from storage.
type AddBanEntryStore interface {
	BanEntryByHash(ctx context.Context, hash string) (*model.BanEntry, error)
	// InsertBanEntries writes rows; values already listed keep their original row (MOD-22).
	InsertBanEntries(ctx context.Context, rows []model.BanEntry) (int, error)
}

// AddBanEntry hashes and lists a raw value (MOD-23).
type AddBanEntry struct {
	store AddBanEntryStore
	audit *Recorder
	d     Deps
}

// NewAddBanEntry returns the use case.
func NewAddBanEntry(store AddBanEntryStore, d Deps) *AddBanEntry {
	return &AddBanEntry{store: store, audit: NewRecorder(d), d: d}
}

// Run lists the value; an already-listed value returns its existing row.
func (u *AddBanEntry) Run(ctx context.Context, actorID string, in AddBanEntryInput) (BanEntry, error) {
	note := strings.TrimSpace(in.Note)
	reason := strings.TrimSpace(in.Reason)
	if len(note) < model.NoteMin {
		return BanEntry{}, model.ErrNoteRequired
	}
	if reason == "" {
		return BanEntry{}, model.ErrReasonRequired
	}
	value := strings.TrimSpace(in.Value)
	if in.Kind == model.BanKindEmail {
		value = canonicalEmail(value)
	}
	hash := banHash(u.d, value)
	existing, err := u.store.BanEntryByHash(ctx, hash)
	if err != nil {
		return BanEntry{}, err
	}
	if existing == nil {
		row := model.BanEntry{ID: ids.New(), Kind: in.Kind, ValueHash: hash, Reason: reason, Note: &note, ActorID: &actorID, CreatedAt: u.d.Clock.Now()}
		if _, err := u.store.InsertBanEntries(ctx, []model.BanEntry{row}); err != nil {
			return BanEntry{}, err
		}
		existing = &row
		_ = u.audit.Record(ctx, model.AuditEntry{Actor: actorID, Action: model.AuditBanListAdd, Entity: model.AuditEntityBanEntry, EntityID: row.ID,
			After: map[string]any{"kind": row.Kind, "hashPrefix": hashPrefix(hash), "reason": reason, "note": note}})
	}
	emails, err := u.d.Staff.StaffEmails(ctx, []string{actorID})
	if err != nil {
		return BanEntry{}, err
	}
	return banEntryOf(*existing, emails), nil
}
