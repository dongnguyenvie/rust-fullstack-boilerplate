package app

import (
	"context"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
	profilesport "api/module/profiles/port"
)

// moderationProfiles gives moderation the profiles module's moderation reads (CLEAR_CONTENT, the
// verified badge). Profiles is built after moderation (users takes moderation's admin index), so
// modules.go fills p once profiles is built.
type moderationProfiles struct{ p profilesport.ModerationReads }

func (m *moderationProfiles) ClearField(ctx context.Context, userID string, field enum.ClearableField) (*string, error) {
	return m.p.ClearField(ctx, userID, field)
}

func (m *moderationProfiles) VerificationBadge(ctx context.Context, userID string) (*time.Time, []string, error) {
	return m.p.VerificationBadge(ctx, userID)
}

func (m *moderationProfiles) SetVerified(ctx context.Context, userID string, at time.Time, photoIDs []string) error {
	return m.p.SetVerified(ctx, userID, at, photoIDs)
}

// moderationLate gives moderation the reads of modules built after it: the staff emails of admin
// and the demo members of users. modules.go fills them once those are built; every call happens
// after startup.
type moderationLate struct {
	staff adminport.ModerationReads
	demo  interface {
		DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
	}
}

func (m *moderationLate) StaffEmails(ctx context.Context, ids []string) (map[string]string, error) {
	return m.staff.StaffEmails(ctx, ids)
}

func (m *moderationLate) DemoAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return m.demo.DemoAmong(ctx, ids)
}
