package biz

import (
	"context"

	"api/module/photos/model"
)

// BlurPreviews are the likes-you tiles of several members, in the order of userIDs, with one photo
// read for all of them (MAT-27); a member without an approved photo, or whose copy cannot be made,
// gets a tile without an image.
type BlurPreviews struct {
	store VisiblePhotosStore
	d     Deps
	blur  blurrer
}

// NewBlurPreviews returns the use case.
func NewBlurPreviews(store VisiblePhotosStore, d Deps) *BlurPreviews {
	return &BlurPreviews{store: store, d: d, blur: newBlurrer(d)}
}

// Run is one tile per id of userIDs.
func (u *BlurPreviews) Run(ctx context.Context, userIDs []string) []LikePreview {
	out := make([]LikePreview, len(userIDs))
	if len(userIDs) == 0 {
		return out
	}
	rows, err := u.store.VisiblePhotos(ctx, userIDs)
	if err != nil {
		u.d.Log.WarnContext(ctx, "photos: blur previews read failed", "err", err)
		return out
	}
	// Rows come by user, then position: the first of a member is the main photo.
	main := make(map[string]model.Photo, len(userIDs))
	for _, p := range rows {
		if _, ok := main[p.UserID]; !ok {
			main[p.UserID] = p
		}
	}
	for i, id := range userIDs {
		if p, ok := main[id]; ok {
			out[i] = u.blur.of(ctx, id, p)
		}
	}
	return out
}
