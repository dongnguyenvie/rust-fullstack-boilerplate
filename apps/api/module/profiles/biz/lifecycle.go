package biz

import (
	"context"

	"api/module/profiles/model"
)

// OnOnboarded is PRO-50..51: the default settings are stored once the birthday is known, so
// discovery can join on a real row (idempotent: an existing row is kept).
func (s *Service) OnOnboarded(ctx context.Context, ev model.UserLifecycle) error {
	userID := ev.UserID
	if userID == "" {
		return nil
	}
	m, err := s.Members.Member(ctx, userID)
	if err != nil || m == nil {
		return err
	}
	return s.Store.EnsureDiscovery(ctx, defaultSettings(userID, m.Birthday, s.Clock.Now()))
}

// OnPurged is ACC-61: the purge removes the member's profile, prompts, settings and Spotify.
func (s *Service) OnPurged(ctx context.Context, ev model.UserLifecycle) error {
	if ev.UserID == "" {
		return nil
	}
	return s.Store.PurgeMember(ctx, ev.UserID)
}
