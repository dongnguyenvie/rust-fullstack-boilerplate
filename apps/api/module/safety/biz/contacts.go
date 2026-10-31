package biz

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"regexp"
	"strings"
	"time"

	"api/common/ids"
	"api/module/safety/model"
)

var hashRe = regexp.MustCompile(`^[0-9a-f]{64}$`)

// ContactBlockConfig is SAF-49.
type ContactBlockConfig struct {
	Pepper        string `json:"pepper"`
	PepperVersion string `json:"pepperVersion"`
	MaxHashes     int    `json:"maxHashes"`
}

// ContactBlockSummary is SAF-55.
type ContactBlockSummary struct {
	Count         int        `json:"count"`
	SyncedAt      *time.Time `json:"syncedAt"`
	PepperVersion *string    `json:"pepperVersion"`
}

// ContactHash is one uploaded hash.
type ContactHash struct {
	Kind string
	Hash string
}

// ContactBlockConfig returns the pepper and its version.
func (s *Service) ContactBlockConfig() ContactBlockConfig {
	return ContactBlockConfig{Pepper: s.Pepper, PepperVersion: model.PepperVersion, MaxHashes: model.MaxHashes}
}

// ContactBlocks is the member's summary.
func (s *Service) ContactBlocks(ctx context.Context, ownerID string) (ContactBlockSummary, error) {
	n, at, err := s.Store.ContactSummary(ctx, ownerID)
	out := ContactBlockSummary{Count: n}
	if n > 0 {
		v := model.PepperVersion
		out.SyncedAt, out.PepperVersion = at, &v
	}
	return out, err
}

// SyncContactBlocks is SAF-48..51: replaces the whole set in one transaction.
func (s *Service) SyncContactBlocks(ctx context.Context, ownerID, pepperVersion string, hashes []ContactHash) (ContactBlockSummary, error) {
	if pepperVersion != model.PepperVersion {
		return ContactBlockSummary{}, model.ErrPepperOutdated
	}
	if len(hashes) > model.MaxHashes {
		return ContactBlockSummary{}, model.ErrInvalidHashes
	}
	now := s.now()
	seen := map[string]bool{}
	rows := make([]model.ContactBlock, 0, len(hashes))
	for _, h := range hashes {
		if (h.Kind != model.ContactPhone && h.Kind != model.ContactEmail) || !hashRe.MatchString(h.Hash) {
			return ContactBlockSummary{}, model.ErrInvalidHashes
		}
		if k := h.Kind + ":" + h.Hash; !seen[k] {
			seen[k] = true
			rows = append(rows, model.ContactBlock{ID: ids.New(), OwnerID: ownerID, Kind: h.Kind, Hash: h.Hash, PepperVersion: pepperVersion, CreatedAt: now})
		}
	}
	if err := s.Store.ReplaceContactBlocks(ctx, ownerID, rows); err != nil {
		return ContactBlockSummary{}, err
	}
	return s.ContactBlocks(ctx, ownerID)
}

// RemoveAllContactBlocks is SAF-52.
func (s *Service) RemoveAllContactBlocks(ctx context.Context, ownerID string) error {
	return s.Store.DeleteContactBlocks(ctx, ownerID)
}

// ContactExcluded is SAF-51: members the viewer must not see and members who must not see the
// viewer, by contact hash. Stale index entries are refreshed first (SAF-54).
func (s *Service) ContactExcluded(ctx context.Context, viewerID string) ([]string, error) {
	// A viewer never indexed is hashed now with a zero stamp (it must not move the watermark past
	// members whose change is still waiting); later identity changes come through RefreshIndex.
	if st, err := s.Store.IndexState(ctx, viewerID); err != nil {
		return nil, err
	} else if st == nil || st.PepperVersion != model.PepperVersion {
		if err := s.indexUser(ctx, viewerID, time.Unix(0, 0)); err != nil {
			return nil, err
		}
	}
	if err := s.RefreshIndex(ctx, model.IndexBatch); err != nil {
		return nil, err
	}
	return s.Store.ExcludedByContacts(ctx, viewerID)
}

// RefreshIndex (re)hashes the identities of members changed since the watermark (SAF-54), oldest
// change first, so the watermark never skips a member.
func (s *Service) RefreshIndex(ctx context.Context, limit int) error {
	since, err := s.Store.IndexWatermark(ctx, model.PepperVersion)
	if err != nil {
		return err
	}
	stamps, err := s.Members.IdentityChanges(ctx, since, limit)
	if err != nil {
		return err
	}
	for _, st := range stamps {
		if err := s.indexUser(ctx, st.UserID, st.ChangedAt); err != nil {
			return err
		}
	}
	return nil
}

// indexUser hashes a member's phone identity and emails (tombstone .invalid ones excluded).
func (s *Service) indexUser(ctx context.Context, userID string, stamp time.Time) error {
	ident, err := s.Members.Identities(ctx, userID)
	if err != nil {
		return err
	}
	now := s.now()
	seen := map[string]bool{}
	var rows []model.ContactIdentityHash
	add := func(kind, value string) {
		h := s.Hash(kind, value)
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
	return s.Store.ReplaceIdentityHashes(ctx, userID, rows, model.ContactIndexState{
		UserID: userID, PepperVersion: model.PepperVersion, IndexedAt: stamp, CreatedAt: now,
	})
}

// Hash is SAF-49: lower-case hex SHA-256("<pepper>:<kind>:<value>"), the function the device runs.
func (s *Service) Hash(kind, value string) string {
	sum := sha256.Sum256([]byte(s.Pepper + ":" + kind + ":" + value))
	return hex.EncodeToString(sum[:])
}
