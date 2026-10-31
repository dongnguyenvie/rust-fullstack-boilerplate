package biz

import (
	"context"

	"api/module/discovery/model"
)

// MyCardPreview is PRO-40: the viewer's own card as the deck renders it, distance fixed to 1 km
// (none where other viewers get none), never super liked.
type MyCardPreview struct{ d Deps }

// NewMyCardPreview returns the use case.
func NewMyCardPreview(d Deps) *MyCardPreview { return &MyCardPreview{d: d} }

// Run is the card; a member without a public profile yet is ONBOARDING_REQUIRED.
func (u *MyCardPreview) Run(ctx context.Context, viewerID string) (DeckCard, error) {
	found, err := u.d.Profiles.PublicProfiles(ctx, viewerID, []string{viewerID})
	if err != nil {
		return DeckCard{}, err
	}
	card, ok := found[viewerID]
	if !ok {
		return DeckCard{}, model.ErrOnboardingRequired
	}
	if card.DistanceKm != nil {
		km := model.PreviewDistanceKm
		card.DistanceKm = &km
	}
	return DeckCard{Profile: card}, nil
}
