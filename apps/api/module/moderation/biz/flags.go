package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/internal/enum"
	safetyport "api/module/safety/port"
)

// UserFlags are the automatic flags, which safety raises and owns; moderation reads the queue and
// resolves them. With the ctx of a decision the writes join its transaction.
type UserFlags interface {
	FlagQueue(ctx context.Context, typ enum.UserFlagType, offset, limit int) ([]safetyport.ModerationFlag, error)
	Flag(ctx context.Context, id string) (*safetyport.ModerationFlag, error)
	FlagsOf(ctx context.Context, userID string, limit int) ([]safetyport.ModerationFlag, error)
	ResolveFlag(ctx context.Context, id, resolution string, at time.Time) error
	// ResolveAutoHide closes the member's open AUTO_HIDDEN flag with the resolution.
	ResolveAutoHide(ctx context.Context, userID, resolution string, at time.Time) error
}

// FlagItem is a flag in the queue (MOD-39).
type FlagItem struct {
	ID         string
	UserID     string
	UserName   *string
	UserStatus *string
	Type       enum.UserFlagType
	Priority   enum.ModerationPriority
	Details    json.RawMessage
	Resolution *string
	CreatedAt  time.Time
	ResolvedAt *time.Time
}

// flagItems renders flags with their member's name and status (one batch).
func flagItems(ctx context.Context, d Deps, rows []safetyport.ModerationFlag) ([]FlagItem, error) {
	ids := make([]string, len(rows))
	for i, f := range rows {
		ids[i] = f.UserID
	}
	states, err := d.Accounts.States(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := make([]FlagItem, len(rows))
	for i, f := range rows {
		item := FlagItem{ID: f.ID, UserID: f.UserID, Type: f.Type, Priority: f.Priority, Resolution: f.Resolution, CreatedAt: f.CreatedAt, ResolvedAt: f.ResolvedAt}
		if len(f.Details) > 0 {
			item.Details = f.Details
		}
		if st := states[f.UserID]; st.Exists {
			item.UserName = st.FirstName
			status := string(st.Status)
			item.UserStatus = &status
		}
		out[i] = item
	}
	return out, nil
}

// liftAutoHide ends an auto-hide: the flag resolves and HIDDEN returns to ACTIVE (SAF-22,
// SAF-37); a failure is logged.
func liftAutoHide(ctx context.Context, d Deps, userID, resolution string) {
	if err := d.Flags.ResolveAutoHide(ctx, userID, resolution, d.Clock.Now()); err != nil {
		d.Log.ErrorContext(ctx, "moderation: lifting an auto-hide failed", "userId", userID, "err", err)
		return
	}
	states, err := d.Accounts.States(ctx, []string{userID})
	if err != nil || states[userID].Status != enum.MemberStatusHidden {
		return
	}
	if err := d.Accounts.SetStatus(ctx, userID, enum.MemberStatusActive, states[userID].SuspendedUntil); err != nil {
		d.Log.ErrorContext(ctx, "moderation: reactivating a member failed", "userId", userID, "err", err)
	}
}
