package biz

import (
	"context"
	"errors"

	"api/component/uploadprovider"
	"api/module/photos/model"
)

// BlurPreviews are the likes-you tiles of several members, in the order of userIDs, with one photo
// read for all of them (MAT-27); a member without an approved photo, or whose copy cannot be made,
// gets a tile without an image.
func (s *Service) BlurPreviews(ctx context.Context, userIDs []string) []LikePreview {
	out := make([]LikePreview, len(userIDs))
	if len(userIDs) == 0 {
		return out
	}
	rows, err := s.Store.VisiblePhotos(ctx, userIDs)
	if err != nil {
		s.Log.WarnContext(ctx, "photos: blur previews read failed", "err", err)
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
			out[i] = s.blurOf(ctx, id, p)
		}
	}
	return out
}

// blurOf is the blurred copy of photo, made on first use and kept under the owner's derived/
// prefix, as a presigned URL.
func (s *Service) blurOf(ctx context.Context, userID string, photo model.Photo) LikePreview {
	key := model.BlurKey(userID, photo.ID)
	if _, err := s.Signer.Head(ctx, key); err != nil {
		if !errors.Is(err, uploadprovider.ErrNotFound) {
			s.Log.WarnContext(ctx, "photos: blur head failed", "err", err)
			return LikePreview{}
		}
		if err := s.makeBlur(ctx, photo.StorageKey, key); err != nil {
			s.Log.WarnContext(ctx, "photos: blur for a liker photo failed", "err", err)
			return LikePreview{}
		}
	}
	u, err := s.Signer.PresignGet(ctx, key, model.PhotoURLTTL)
	if err != nil {
		return LikePreview{}
	}
	return LikePreview{ImageURL: &u}
}
