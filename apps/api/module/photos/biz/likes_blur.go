package biz

import "context"

// BlurPreview is the blurred copy of a member's main approved photo for Top Picks' locked tiles
// (MAT-27). The image URL is nil when the member has no approved photo or the copy cannot be
// made (storage or decoding down).
type BlurPreview struct {
	store VisiblePhotosStore
	blur  blurrer
}

// NewBlurPreview returns the use case.
func NewBlurPreview(store VisiblePhotosStore, d Deps) *BlurPreview {
	return &BlurPreview{store: store, blur: newBlurrer(d)}
}

// Run is the tile of userID.
func (u *BlurPreview) Run(ctx context.Context, userID string) LikePreview {
	rows, err := u.store.VisiblePhotos(ctx, []string{userID})
	if err != nil || len(rows) == 0 {
		return LikePreview{}
	}
	return u.blur.of(ctx, userID, rows[0])
}
