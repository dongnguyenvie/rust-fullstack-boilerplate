package biz

import (
	"context"

	"api/internal/enum"
	"api/module/profiles/model"
)

// PauseProfileStore is what pausing needs from storage.
type PauseProfileStore interface {
	UpdateProfileStore
}

// PauseProfile is PRO-60: ACTIVE → PAUSED, hidden from decks and likes-you while matches and
// chats keep working.
type PauseProfile struct {
	store PauseProfileStore
	d     Deps
	view  *MyProfile
}

// NewPauseProfile returns the use case.
func NewPauseProfile(store PauseProfileStore, d Deps) *PauseProfile {
	return &PauseProfile{store: store, d: d, view: NewMyProfile(store, d)}
}

// Run pauses the profile. Idempotent; any other status (onboarding, hidden, suspended, …) is
// refused.
func (u *PauseProfile) Run(ctx context.Context, userID string) (MyProfileView, error) {
	m, err := memberOf(ctx, u.d.Members, userID)
	if err != nil {
		return MyProfileView{}, err
	}
	if m.Status == enum.MemberStatusPaused {
		return u.view.Run(ctx, userID)
	}
	if m.Status != enum.MemberStatusActive {
		return MyProfileView{}, refusePause(m.Status)
	}
	moved, err := u.d.Members.TransitionStatus(ctx, userID, enum.MemberStatusActive, enum.MemberStatusPaused)
	if err != nil {
		return MyProfileView{}, err
	}
	if !moved {
		return MyProfileView{}, model.ErrPauseNotAllowed
	}
	now := u.d.Clock.Now()
	if err := u.store.SaveProfile(ctx, userID, map[string]any{"paused_at": now}, nil, now); err != nil {
		return MyProfileView{}, err
	}
	return u.view.Run(ctx, userID)
}

func refusePause(status enum.MemberStatus) error {
	if status == enum.MemberStatusOnboarding {
		return model.ErrOnboardingRequired
	}
	return model.ErrPauseNotAllowed
}
