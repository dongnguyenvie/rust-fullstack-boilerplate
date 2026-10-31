package biz

import (
	"bytes"
	"context"
	"errors"

	"api/component/imageproc"
	"api/component/uploadprovider"
	"api/module/photos/model"
)

// BlurPreview is the blurred copy of a member's main approved photo for the free likes-you view
// and Top Picks' locked tiles (MAT-27). It is made on first use and kept in storage under the
// owner's derived/ prefix; the image URL is nil when the member has no approved photo or the copy
// cannot be made (storage or decoding down).
func (s *Service) BlurPreview(ctx context.Context, userID string) LikePreview {
	rows, err := s.Store.VisiblePhotos(ctx, []string{userID})
	if err != nil || len(rows) == 0 {
		return LikePreview{}
	}
	photo := rows[0]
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

func (s *Service) makeBlur(ctx context.Context, original, key string) error {
	data, err := s.Objects.Get(ctx, original)
	if err != nil {
		return err
	}
	img, err := s.Images.Process(ctx, bytes.NewReader(data), imageproc.Options{
		Format: imageproc.FormatJPEG, Quality: model.LikesYouBlurQuality,
		MaxWidth: model.LikesYouBlurWidthPx, BlurSigma: model.LikesYouBlurSigma,
	})
	if err != nil {
		return err
	}
	return s.Objects.Put(ctx, key, img.Data, img.ContentType)
}

// deleteBlur removes a photo's blurred copy, best effort (it is remade on demand).
func (s *Service) deleteBlur(ctx context.Context, userID, photoID string) {
	_ = s.Signer.Delete(ctx, model.BlurKey(userID, photoID))
}
