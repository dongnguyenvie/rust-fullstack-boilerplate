package biz

import (
	"context"

	"api/module/profiles/model"
)

// ProfileTextStore is what the text read needs from storage.
type ProfileTextStore interface {
	Profile(ctx context.Context, userID string) (*model.Profile, error)
}

// ProfileTextView is the free text of a profile (safety's report evidence, SAF-34).
type ProfileTextView struct {
	Bio      *string
	JobTitle *string
	Company  *string
	School   *string
}

// ProfileText reads the free text of a member's profile.
type ProfileText struct{ store ProfileTextStore }

// NewProfileText returns the use case.
func NewProfileText(store ProfileTextStore, _ Deps) *ProfileText { return &ProfileText{store: store} }

// Run reads the member's profile text; nil when the member has no profile.
func (u *ProfileText) Run(ctx context.Context, userID string) (*ProfileTextView, error) {
	p, err := u.store.Profile(ctx, userID)
	if err != nil || p == nil {
		return nil, err
	}
	return &ProfileTextView{Bio: p.Bio, JobTitle: p.JobTitle, Company: p.Company, School: p.School}, nil
}
