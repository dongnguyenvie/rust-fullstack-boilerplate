package biz

import (
	"context"

	"api/internal/enum"
	"api/module/profiles/model"
)

// ResumeProfileStore is what resuming needs from storage.
type ResumeProfileStore interface {
	UpdateProfileStore
}

// ResumeProfile is PRO-63: PAUSED → ACTIVE at once.
type ResumeProfile struct {
	store ResumeProfileStore
	d     Deps
	view  *MyProfile
}

// NewResumeProfile returns the use case.
func NewResumeProfile(store ResumeProfileStore, d Deps) *ResumeProfile {
	return &ResumeProfile{store: store, d: d, view: NewMyProfile(store, d)}
}

// Run resumes the profile. Idempotent for an active member.
func (u *ResumeProfile) Run(ctx context.Context, userID string) (MyProfileView, error) {
	m, err := memberOf(ctx, u.d.Members, userID)
	if err != nil {
		return MyProfileView{}, err
	}
	if m.Status == enum.MemberStatusActive {
		return u.view.Run(ctx, userID)
	}
	if m.Status != enum.MemberStatusPaused {
		return MyProfileView{}, refusePause(m.Status)
	}
	moved, err := u.d.Members.TransitionStatus(ctx, userID, enum.MemberStatusPaused, enum.MemberStatusActive)
	if err != nil {
		return MyProfileView{}, err
	}
	if !moved {
		return MyProfileView{}, model.ErrPauseNotAllowed
	}
	if err := u.store.SaveProfile(ctx, userID, map[string]any{"paused_at": nil}, nil, u.d.Clock.Now()); err != nil {
		return MyProfileView{}, err
	}
	return u.view.Run(ctx, userID)
}
