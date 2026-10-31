package biz

import (
	"context"
	"fmt"
	"strings"
	"time"

	"api/internal/enum"
	"api/module/profiles/model"
)

// ModerationReadsStore is what the moderation reads need from storage.
type ModerationReadsStore interface {
	Profile(ctx context.Context, userID string) (*model.Profile, error)
	SetVerified(ctx context.Context, userID string, at time.Time, photoIDs []string) error
	// ClearColumn sets one text column of the profile to NULL and returns its old value.
	ClearColumn(ctx context.Context, userID, column string) (*string, error)
	// DeletePrompts deletes the member's prompt answers and returns them in display order.
	DeletePrompts(ctx context.Context, userID string) ([]model.ProfilePrompt, error)
}

// clearColumns are the profile columns CLEAR_CONTENT blanks (MOD-19).
var clearColumns = map[enum.ClearableField]string{
	enum.ClearableFieldBio: "bio", enum.ClearableFieldJobTitle: "job_title", enum.ClearableFieldCompany: "company", enum.ClearableFieldSchool: "school",
}

// ModerationReads answers the moderation module's reads and writes of profiles (the profiles
// port ModerationReads).
type ModerationReads struct{ store ModerationReadsStore }

// NewModerationReads returns the reads.
func NewModerationReads(store ModerationReadsStore) *ModerationReads {
	return &ModerationReads{store: store}
}

// VerificationBadge implements port.ModerationReads.
func (r *ModerationReads) VerificationBadge(ctx context.Context, userID string) (*time.Time, []string, error) {
	p, err := r.store.Profile(ctx, userID)
	if err != nil || p == nil {
		return nil, nil, err
	}
	return p.VerifiedAt, p.VerifiedPhotoIDs, nil
}

// SetVerified implements port.ModerationReads.
func (r *ModerationReads) SetVerified(ctx context.Context, userID string, at time.Time, photoIDs []string) error {
	return r.store.SetVerified(ctx, userID, at, photoIDs)
}

// ClearField implements port.ModerationReads (PRO-145 for PROMPTS: the audit entry keeps
// `key: answer` lines).
func (r *ModerationReads) ClearField(ctx context.Context, userID string, field enum.ClearableField) (*string, error) {
	if field == enum.ClearableFieldPrompts {
		rows, err := r.store.DeletePrompts(ctx, userID)
		if err != nil || len(rows) == 0 {
			return nil, err
		}
		lines := make([]string, len(rows))
		for i, p := range rows {
			lines[i] = p.PromptKey + ": " + p.Answer
		}
		out := strings.Join(lines, "\n")
		return &out, nil
	}
	col, ok := clearColumns[field]
	if !ok {
		return nil, fmt.Errorf("profiles: %q is not a clearable field", field)
	}
	return r.store.ClearColumn(ctx, userID, col)
}
