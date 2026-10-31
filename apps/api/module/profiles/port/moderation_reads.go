package port

import (
	"context"
	"time"

	"api/internal/enum"
)

// ModerationReads answers the moderation module's reads and writes of profiles and
// profile_prompts: the verified badge (MOD-63, MOD-65, PRO-131) and CLEAR_CONTENT (MOD-19,
// PRO-145). Every call made with the ctx of a moderation transaction joins it (common/dbtx).
type ModerationReads interface {
	// VerificationBadge is when the member was verified and the photos checked then; nil and
	// empty without a profile or a badge.
	VerificationBadge(ctx context.Context, userID string) (verifiedAt *time.Time, photoIDs []string, err error)
	// SetVerified records an approved verification: the badge and its photo snapshot.
	SetVerified(ctx context.Context, userID string, at time.Time, photoIDs []string) error
	// ClearField blanks a profile text field, or every prompt answer for PROMPTS, and returns the
	// old value (prompts as `key: answer` lines); nil when there was none.
	ClearField(ctx context.Context, userID string, field enum.ClearableField) (*string, error)
}
