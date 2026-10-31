package biz

import (
	"context"

	"api/internal/enum"
	"api/module/discovery/port"
)

const minApprovedPhotos = port.MinApprovedPhotos

// IncognitoStore lists incognito members without a like on the viewer.
type IncognitoStore interface {
	IncognitoHidden(ctx context.Context, viewerID string) ([]string, error)
}

// Incognito is DIS-91, DIS-93: incognito members who hold INCOGNITO stay out of the viewer's deck
// unless they have a current like or super like on the viewer. A lapsed plan stops applying the
// stored flag. Likes-you and matches never read this (DIS-92).
type Incognito struct {
	store IncognitoStore
	d     Deps
}

// NewIncognito returns the incognito exclusion.
func NewIncognito(store IncognitoStore, d Deps) *Incognito { return &Incognito{store: store, d: d} }

var _ port.ExclusionProvider = (*Incognito)(nil)

// ExcludedUserIDs implements port.ExclusionProvider.
func (i *Incognito) ExcludedUserIDs(ctx context.Context, viewerID string) ([]string, error) {
	ids, err := i.store.IncognitoHidden(ctx, viewerID)
	if err != nil {
		return nil, err
	}
	out := []string{}
	for _, id := range ids {
		ok, err := i.d.Entitlements.Has(ctx, id, enum.PaidFeatureIncognito)
		if err != nil {
			return nil, err
		}
		if ok {
			out = append(out, id)
		}
	}
	return out, nil
}
