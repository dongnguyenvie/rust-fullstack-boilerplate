package biz

import (
	"context"

	"api/internal/enum"
	photosport "api/module/photos/port"
	"api/module/profiles/model"
)

// PublicProfile is what another member may see (P3, PRO-11, PRO-25): never the birthday,
// coordinates, email or account status.
type PublicProfile struct {
	UserID         string
	FirstName      *string
	Age            *int
	DistanceKm     *int
	PassportPlace  *PassportPlace
	Photos         []photosport.Photo
	Bio            *string
	Interests      []string
	JobTitle       *string
	Company        *string
	School         *string
	HeightCm       *int
	LookingFor     *enum.LookingFor
	Lifestyle      Lifestyle
	Prompts        []PromptAnswer
	Video          *photosport.ProfileVideo
	Spotify        *PublicSpotify
	Gender         *enum.Gender
	RecentlyActive bool
	Verified       bool
}

// PublicProfileStore is what the single public profile needs from storage.
type PublicProfileStore interface {
	PublicProfilesStore
}

// PublicProfileOne is the public view of one member.
type PublicProfileOne struct{ batch *PublicProfiles }

// NewPublicProfile returns the use case.
func NewPublicProfile(store PublicProfileStore, d Deps) *PublicProfileOne {
	return &PublicProfileOne{batch: NewPublicProfiles(store, d)}
}

// Run is the public view of one member; NOT_FOUND when hidden from this viewer (P3.4).
func (u *PublicProfileOne) Run(ctx context.Context, viewerID, userID string) (PublicProfile, error) {
	profiles, err := u.batch.Run(ctx, viewerID, []string{userID})
	if err != nil {
		return PublicProfile{}, err
	}
	p, ok := profiles[userID]
	if !ok {
		return PublicProfile{}, model.ErrNotFound
	}
	return p, nil
}
