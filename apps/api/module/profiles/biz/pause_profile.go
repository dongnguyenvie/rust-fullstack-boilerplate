package biz

import (
	"context"
	"strconv"

	"api/internal/enum"
	"api/module/profiles/model"
)

// PauseProfile is PRO-60: ACTIVE → PAUSED, hidden from decks and likes-you while matches and
// chats keep working. Idempotent; any other status (onboarding, hidden, suspended, …) is refused.
func (s *Service) PauseProfile(ctx context.Context, userID string) (MyProfile, error) {
	m, err := s.member(ctx, userID)
	if err != nil {
		return MyProfile{}, err
	}
	if m.Status == enum.MemberStatusPaused {
		return s.MyProfile(ctx, userID)
	}
	if m.Status != enum.MemberStatusActive {
		return MyProfile{}, refusePause(m.Status)
	}
	moved, err := s.Members.TransitionStatus(ctx, userID, enum.MemberStatusActive, enum.MemberStatusPaused)
	if err != nil {
		return MyProfile{}, err
	}
	if !moved {
		return MyProfile{}, model.ErrPauseNotAllowed
	}
	now := s.Clock.Now()
	if err := s.Store.SaveProfile(ctx, userID, map[string]any{"paused_at": now}, nil, now); err != nil {
		return MyProfile{}, err
	}
	return s.MyProfile(ctx, userID)
}

// ResumeProfile is PRO-63: PAUSED → ACTIVE at once. Idempotent for an active member.
func (s *Service) ResumeProfile(ctx context.Context, userID string) (MyProfile, error) {
	m, err := s.member(ctx, userID)
	if err != nil {
		return MyProfile{}, err
	}
	if m.Status == enum.MemberStatusActive {
		return s.MyProfile(ctx, userID)
	}
	if m.Status != enum.MemberStatusPaused {
		return MyProfile{}, refusePause(m.Status)
	}
	moved, err := s.Members.TransitionStatus(ctx, userID, enum.MemberStatusPaused, enum.MemberStatusActive)
	if err != nil {
		return MyProfile{}, err
	}
	if !moved {
		return MyProfile{}, model.ErrPauseNotAllowed
	}
	if err := s.Store.SaveProfile(ctx, userID, map[string]any{"paused_at": nil}, nil, s.Clock.Now()); err != nil {
		return MyProfile{}, err
	}
	return s.MyProfile(ctx, userID)
}

func refusePause(status enum.MemberStatus) error {
	if status == enum.MemberStatusOnboarding {
		return model.ErrOnboardingRequired
	}
	return model.ErrPauseNotAllowed
}

func itoa(i int) string { return strconv.Itoa(i) }
