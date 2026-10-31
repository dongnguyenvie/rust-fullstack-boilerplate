package biz

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"strings"
	"time"

	"api/common/ids"
	"api/module/safety/model"
)

// Identities are the phone and email identities of a member (SAF-51): phones in E.164, emails
// as held (the index lowercases and drops tombstone .invalid addresses).
type Identities struct {
	Phones []string
	Emails []string
}

// IdentityStamp is a member whose identities changed at ChangedAt.
type IdentityStamp struct {
	UserID    string
	ChangedAt time.Time
}

// IdentitySource is what safety asks of the users module for the contact index.
type IdentitySource interface {
	Identities(ctx context.Context, userID string) (Identities, error)
	// IdentityChanges lists members whose identities were created or changed after since, oldest
	// change first.
	IdentityChanges(ctx context.Context, since time.Time, limit int) ([]IdentityStamp, error)
}

// ContactIndexStore is what the contact index needs from storage.
type ContactIndexStore interface {
	// IndexWatermark is the latest change stamp indexed with the pepper version, zero when none.
	IndexWatermark(ctx context.Context, version string) (time.Time, error)
	IndexState(ctx context.Context, userID string) (*model.ContactIndexState, error)
	ReplaceIdentityHashes(ctx context.Context, userID string, rows []model.ContactIdentityHash, state model.ContactIndexState) error
	DeleteContactIndex(ctx context.Context, userID string) error
}

// ContactIndex keeps the hashed identities of members current (SAF-54); ContactExcluded reads it.
type ContactIndex struct {
	store ContactIndexStore
	d     Deps
}

// NewContactIndex returns the shared use case.
func NewContactIndex(store ContactIndexStore, d Deps) *ContactIndex {
	return &ContactIndex{store: store, d: d}
}

// Ensure hashes a viewer never indexed, or indexed with an older pepper, with a zero stamp (it
// must not move the watermark past members whose change is still waiting); later identity changes
// come through Refresh.
func (u *ContactIndex) Ensure(ctx context.Context, userID string) error {
	st, err := u.store.IndexState(ctx, userID)
	if err != nil {
		return err
	}
	if st == nil || st.PepperVersion != model.PepperVersion {
		return u.indexUser(ctx, userID, time.Unix(0, 0))
	}
	return nil
}

// Refresh (re)hashes the identities of members changed since the watermark (SAF-54), oldest
// change first, so the watermark never skips a member.
func (u *ContactIndex) Refresh(ctx context.Context, limit int) error {
	since, err := u.store.IndexWatermark(ctx, model.PepperVersion)
	if err != nil {
		return err
	}
	stamps, err := u.d.IdentitySource.IdentityChanges(ctx, since, limit)
	if err != nil {
		return err
	}
	for _, st := range stamps {
		if err := u.indexUser(ctx, st.UserID, st.ChangedAt); err != nil {
			return err
		}
	}
	return nil
}

// indexUser hashes a member's phone identity and emails (tombstone .invalid ones excluded).
func (u *ContactIndex) indexUser(ctx context.Context, userID string, stamp time.Time) error {
	ident, err := u.d.IdentitySource.Identities(ctx, userID)
	if err != nil {
		return err
	}
	now := u.d.Clock.Now()
	seen := map[string]bool{}
	var rows []model.ContactIdentityHash
	add := func(kind, value string) {
		h := hashContact(u.d.Pepper, kind, value)
		if !seen[kind+h] {
			seen[kind+h] = true
			rows = append(rows, model.ContactIdentityHash{ID: ids.New(), UserID: userID, Kind: kind, Hash: h, PepperVersion: model.PepperVersion, CreatedAt: now})
		}
	}
	for _, e := range ident.Emails {
		e = strings.ToLower(strings.TrimSpace(e))
		if strings.Contains(e, "@") && !strings.HasSuffix(e, ".invalid") {
			add(model.ContactEmail, e)
		}
	}
	for _, p := range ident.Phones {
		if p != "" {
			add(model.ContactPhone, p)
		}
	}
	return u.store.ReplaceIdentityHashes(ctx, userID, rows, model.ContactIndexState{
		UserID: userID, PepperVersion: model.PepperVersion, IndexedAt: stamp, CreatedAt: now,
	})
}

// hashContact is SAF-49: lower-case hex SHA-256("<pepper>:<kind>:<value>"), the function the
// device runs.
func hashContact(pepper, kind, value string) string {
	sum := sha256.Sum256([]byte(pepper + ":" + kind + ":" + value))
	return hex.EncodeToString(sum[:])
}
