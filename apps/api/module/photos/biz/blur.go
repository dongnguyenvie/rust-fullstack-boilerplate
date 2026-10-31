package biz

import (
	"bytes"
	"context"
	"errors"

	"api/component/imageproc"
	"api/component/uploadprovider"
	"api/module/photos/model"
)

// blurrer makes, serves and deletes the blurred copies of main photos (MAT-27); BlurPreview,
// BlurPreviews and the photo removals share it.
type blurrer struct{ d Deps }

func newBlurrer(d Deps) blurrer { return blurrer{d: d} }

// of is the blurred copy of photo, made on first use and kept under the owner's derived/ prefix,
// as a presigned URL; the image URL is nil when storage or decoding is down.
func (b blurrer) of(ctx context.Context, userID string, photo model.Photo) LikePreview {
	key := model.BlurKey(userID, photo.ID)
	if _, err := b.d.Signer.Head(ctx, key); err != nil {
		if !errors.Is(err, uploadprovider.ErrNotFound) {
			b.d.Log.WarnContext(ctx, "photos: blur head failed", "err", err)
			return LikePreview{}
		}
		if err := b.make(ctx, photo.StorageKey, key); err != nil {
			b.d.Log.WarnContext(ctx, "photos: blur for a liker photo failed", "err", err)
			return LikePreview{}
		}
	}
	u, err := b.d.Signer.PresignGet(ctx, key, model.PhotoURLTTL)
	if err != nil {
		return LikePreview{}
	}
	return LikePreview{ImageURL: &u}
}

func (b blurrer) make(ctx context.Context, original, key string) error {
	data, err := b.d.Objects.Get(ctx, original)
	if err != nil {
		return err
	}
	img, err := b.d.Images.Process(ctx, bytes.NewReader(data), imageproc.Options{
		Format: imageproc.FormatJPEG, Quality: model.LikesYouBlurQuality,
		MaxWidth: model.LikesYouBlurWidthPx, BlurSigma: model.LikesYouBlurSigma,
	})
	if err != nil {
		return err
	}
	return b.d.Objects.Put(ctx, key, img.Data, img.ContentType)
}

// delete removes a photo's blurred copy, best effort (it is remade on demand).
func (b blurrer) delete(ctx context.Context, userID, photoID string) {
	_ = b.d.Signer.Delete(ctx, model.BlurKey(userID, photoID))
}
