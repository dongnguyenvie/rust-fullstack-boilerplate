package biz

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/mail"
	"strings"
	"time"

	"api/common/ids"
	"api/common/paging"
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

// hash is HMAC-SHA256(BAN_LIST_SECRET, value) in hex, the form of ACC-70 and of the under-18 block.
func (s *Service) hash(value string) string {
	m := hmac.New(sha256.New, []byte(s.Config.BanListSecret))
	m.Write([]byte(value))
	return hex.EncodeToString(m.Sum(nil))
}

// canonicalEmail trims and lower-cases an address.
func canonicalEmail(e string) string {
	e = strings.TrimSpace(e)
	if a, err := mail.ParseAddress(e); err == nil {
		e = a.Address
	}
	return strings.ToLower(e)
}

// FindBan answers a sign-in: the oldest listed entry matching any identity, nil when none.
func (s *Service) FindBan(ctx context.Context, q BanQuery) (*BanHit, error) {
	var hashes []string
	if q.Email != "" {
		hashes = append(hashes, s.hash(canonicalEmail(q.Email)))
	}
	if q.Subject != "" {
		hashes = append(hashes, s.hash(q.Subject))
	}
	if q.Phone != "" {
		hashes = append(hashes, s.hash(strings.TrimSpace(q.Phone)))
	}
	if len(hashes) == 0 {
		return nil, nil
	}
	e, err := s.Store.FindBanEntry(ctx, hashes)
	if err != nil || e == nil {
		return nil, err
	}
	return &BanHit{ID: e.ID, UserID: e.UserID, ActionID: e.ActionID, Reason: e.Reason}, nil
}

// banRows are the ban-list rows of a member's identities (MOD-20).
func (s *Service) banRows(ctx context.Context, userID string, a *model.Action, actorID *string) ([]model.BanEntry, error) {
	values, err := s.Accounts.IdentityValues(ctx, userID)
	if err != nil {
		return nil, err
	}
	now := s.Clock.Now()
	rows := make([]model.BanEntry, 0, len(values))
	for _, v := range values {
		val := v.Value
		if v.Kind == model.BanKindEmail {
			val = canonicalEmail(val)
		}
		rows = append(rows, model.BanEntry{
			ID: ids.New(), Kind: v.Kind, ValueHash: s.hash(val), Reason: a.Reason, UserID: &userID,
			ActionID: &a.ID, ActorID: actorID, CreatedAt: now,
		})
	}
	return rows, nil
}

// BanEntry is a ban-list entry as the console shows it (MOD-21): never the value, only a prefix.
type BanEntry struct {
	ID         string    `json:"id"`
	Kind       string    `json:"kind" enum:"EMAIL,PROVIDER_SUBJECT,PHONE"`
	HashPrefix string    `json:"hashPrefix"`
	Reason     string    `json:"reason"`
	UserID     *string   `json:"userId"`
	ActorID    *string   `json:"actorId"`
	ActorEmail *string   `json:"actorEmail"`
	ActionID   *string   `json:"actionId"`
	CreatedAt  time.Time `json:"createdAt"`
}

func toBanEntry(e model.BanEntry, emails map[string]string) BanEntry {
	out := BanEntry{ID: e.ID, Kind: e.Kind, HashPrefix: e.ValueHash[:min(12, len(e.ValueHash))], Reason: e.Reason, UserID: e.UserID, ActorID: e.ActorID, ActionID: e.ActionID, CreatedAt: e.CreatedAt}
	if e.ActorID != nil {
		if email, ok := emails[*e.ActorID]; ok {
			out.ActorEmail = &email
		}
	}
	return out
}

type banCursor struct {
	At time.Time `json:"at"`
	ID string    `json:"id"`
}

// BanEntries lists the entries newest first (MOD-21).
func (s *Service) BanEntries(ctx context.Context, in paging.Input) (paging.Page[BanEntry], error) {
	var after *time.Time
	var afterID string
	if in.After != "" {
		var c banCursor
		if err := paging.Decode(in.After, &c); err != nil {
			return paging.Page[BanEntry]{}, err
		}
		after, afterID = &c.At, c.ID
	}
	rows, err := s.Store.BanEntries(ctx, after, afterID, in.Size()+1)
	if err != nil {
		return paging.Page[BanEntry]{}, err
	}
	actors := make([]string, 0, len(rows))
	for _, r := range rows {
		if r.ActorID != nil {
			actors = append(actors, *r.ActorID)
		}
	}
	emails, err := s.Store.StaffEmails(ctx, actors)
	if err != nil {
		return paging.Page[BanEntry]{}, err
	}
	items := make([]BanEntry, len(rows))
	for i, r := range rows {
		items[i] = toBanEntry(r, emails)
	}
	return paging.Build(items, in, func(e BanEntry) any { return banCursor{At: e.CreatedAt, ID: e.ID} })
}

// AddBanEntryInput adds a value by hand (MOD-23).
type AddBanEntryInput struct {
	Kind   string
	Value  string
	Reason string
	Note   string
}

// AddBanEntry hashes and lists a raw value; an already-listed value returns its existing row.
func (s *Service) AddBanEntry(ctx context.Context, actorID string, in AddBanEntryInput) (BanEntry, error) {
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
	hash := s.hash(value)
	existing, err := s.Store.BanEntryByHash(ctx, hash)
	if err != nil {
		return BanEntry{}, err
	}
	if existing == nil {
		row := model.BanEntry{ID: ids.New(), Kind: in.Kind, ValueHash: hash, Reason: reason, Note: &note, ActorID: &actorID, CreatedAt: s.Clock.Now()}
		if _, err := s.Store.InsertBanEntries(ctx, []model.BanEntry{row}); err != nil {
			return BanEntry{}, err
		}
		existing = &row
		_ = s.record(ctx, auditEvent{Actor: actorID, Action: actionBanListAdd, Entity: entityBanEntry, EntityID: row.ID,
			After: map[string]any{"kind": row.Kind, "hashPrefix": hash[:12], "reason": reason, "note": note}})
	}
	emails, err := s.Store.StaffEmails(ctx, []string{actorID})
	if err != nil {
		return BanEntry{}, err
	}
	return toBanEntry(*existing, emails), nil
}

// RemoveBanEntry removes an entry by hand with a note (MOD-22).
func (s *Service) RemoveBanEntry(ctx context.Context, actorID, id, note string) error {
	note = strings.TrimSpace(note)
	if len(note) < model.NoteMin {
		return model.ErrNoteRequired
	}
	e, err := s.Store.BanEntryByID(ctx, id)
	if err != nil {
		return err
	}
	if e == nil {
		return model.ErrNotFound
	}
	if err := s.Store.DeleteBanEntry(ctx, id); err != nil {
		return err
	}
	_ = s.record(ctx, auditEvent{Actor: actorID, Action: actionBanListRemove, Entity: entityBanEntry, EntityID: id,
		Before: map[string]any{"kind": e.Kind, "hashPrefix": e.ValueHash[:12], "reason": e.Reason, "userId": e.UserID, "actionId": e.ActionID},
		After:  map[string]any{"note": note}})
	return nil
}
