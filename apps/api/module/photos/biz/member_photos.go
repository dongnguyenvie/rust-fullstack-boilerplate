package biz

import (
	"context"

	"api/module/photos/model"
)

// MemberPhotosStore is what memberPhotos needs from storage.
type MemberPhotosStore interface {
	ActivePhotos(ctx context.Context, userID string) ([]model.Photo, error)
}

// MemberPhotos is another member's gallery in position order (PHO-9). It answers NOT_FOUND when
// the member is not visible or either member blocked the other.
type MemberPhotos struct {
	store MemberPhotosStore
	d     Deps
	urls  urls
}

// NewMemberPhotos returns the use case.
func NewMemberPhotos(store MemberPhotosStore, d Deps) *MemberPhotos {
	return &MemberPhotos{store: store, d: d, urls: newURLs(d)}
}

// Run lists the gallery of memberID for viewerID.
func (u *MemberPhotos) Run(ctx context.Context, viewerID, memberID string) ([]Photo, error) {
	if viewerID != memberID {
		visible, err := u.d.Members.Visible(ctx, memberID)
		if err != nil {
			return nil, err
		}
		if !visible {
			return nil, model.ErrNotFound
		}
		blocked, err := u.d.Blocks.IsBlockedEitherWay(ctx, viewerID, memberID)
		if err != nil {
			return nil, err
		}
		if blocked {
			return nil, model.ErrNotFound
		}
	}
	rows, err := u.store.ActivePhotos(ctx, memberID)
	if err != nil {
		return nil, err
	}
	return u.urls.photos(ctx, rows)
}
