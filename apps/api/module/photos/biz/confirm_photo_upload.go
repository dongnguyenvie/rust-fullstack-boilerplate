package biz

import (
	"bytes"
	"context"
	"time"

	"api/common/ids"
	"api/component/imageproc"
	"api/internal/enum"
	"api/module/photos/model"
)

// originalQuality is the JPEG / WebP quality of a rewritten original.
const originalQuality = 90

// ConfirmPhotoUploadStore is what step 2 of a photo upload needs from storage.
type ConfirmPhotoUploadStore interface {
	TxStore
	PhotoByFile(ctx context.Context, userID, fileID string) (*model.Photo, error)
	CountActive(ctx context.Context, userID string) (int, error)
	ShiftPositions(ctx context.Context, userID string, from int, at time.Time) error
	CreatePhoto(ctx context.Context, p *model.Photo) error
}

// ConfirmPhotoInput is step 2 of a photo upload.
type ConfirmPhotoInput struct {
	UploadID string
	Width    int
	Height   int
	// Position is the intended 0-based slot; later photos shift down. Nil or too large means last,
	// so parallel uploads keep their order.
	Position *int
}

// ConfirmPhotoUpload normalizes the uploaded original and creates the photo at its slot after the
// PUT (PHO-3..5). Idempotent: a retried confirm returns the photo the first one created.
type ConfirmPhotoUpload struct {
	store ConfirmPhotoUploadStore
	d     Deps
	urls  urls
}

// NewConfirmPhotoUpload returns the use case.
func NewConfirmPhotoUpload(store ConfirmPhotoUploadStore, d Deps) *ConfirmPhotoUpload {
	return &ConfirmPhotoUpload{store: store, d: d, urls: newURLs(d)}
}

// Run confirms the upload and stores the photo.
func (u *ConfirmPhotoUpload) Run(ctx context.Context, userID string, in ConfirmPhotoInput) (Photo, error) {
	if min(in.Width, in.Height) < model.PhotoMinSidePx {
		return Photo{}, model.ErrPhotoInvalid
	}
	existing, err := u.store.PhotoByFile(ctx, userID, in.UploadID)
	if err != nil {
		return Photo{}, err
	}
	if existing != nil {
		return u.urls.photo(ctx, *existing)
	}

	// Checks the object exists with the declared size and type.
	file, err := u.d.Files.Confirm(ctx, in.UploadID, userID)
	if err != nil {
		return Photo{}, err
	}
	if file.FeatureType != enum.FileFeatureTypeProfilePhoto {
		return Photo{}, model.ErrPhotoInvalid
	}
	img, err := u.normalize(ctx, file.Key)
	if err != nil {
		return Photo{}, err
	}

	var photo model.Photo
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.Lock(ctx, photoLock(userID)); err != nil {
			return err
		}
		again, err := u.store.PhotoByFile(ctx, userID, file.ID)
		if err != nil || again != nil {
			if again != nil {
				photo = *again
			}
			return err
		}
		count, err := u.store.CountActive(ctx, userID)
		if err != nil {
			return err
		}
		if count >= model.PhotosMax {
			return model.ErrPhotosMax
		}
		attached, err := u.d.Files.Attach(ctx, file.ID, userID)
		if err != nil {
			return err
		}
		if !attached {
			return model.ErrFileUnavailable
		}
		position := count
		if in.Position != nil && *in.Position >= 0 && *in.Position < count {
			position = *in.Position
		}
		now := u.d.Clock.Now()
		if position < count {
			if err := u.store.ShiftPositions(ctx, userID, position, now); err != nil {
				return err
			}
		}
		photo = model.Photo{
			ID: ids.New(), UserID: userID, FileID: file.ID, StorageKey: file.Key, Bucket: file.Bucket,
			Position: position, Width: img.Width, Height: img.Height, ContentType: img.ContentType,
			SizeBytes: len(img.Data), CreatedAt: now, UpdatedAt: now,
		}
		return u.store.CreatePhoto(ctx, &photo)
	})
	if err != nil {
		return Photo{}, err
	}
	return u.urls.photo(ctx, photo)
}

// normalize rewrites the original under its own key (PHO-4): HEIC becomes JPEG, the orientation is
// applied and every metadata block (EXIF with GPS, XMP, IPTC) is dropped. WebP stays WebP; JPEG
// and PNG become JPEG. The decoded size decides PHO-2's smallest side, not the client's.
func (u *ConfirmPhotoUpload) normalize(ctx context.Context, key string) (imageproc.Image, error) {
	data, err := u.d.Objects.Get(ctx, key)
	if err != nil {
		return imageproc.Image{}, err
	}
	info, err := u.d.Images.Probe(ctx, bytes.NewReader(data))
	if err != nil {
		return imageproc.Image{}, model.ErrPhotoInvalid
	}
	format := imageproc.FormatJPEG
	if info.ContentType == "image/webp" {
		format = imageproc.FormatWebP
	}
	img, err := u.d.Images.Process(ctx, bytes.NewReader(data), imageproc.Options{Format: format, Quality: originalQuality})
	if err != nil {
		return imageproc.Image{}, model.ErrPhotoInvalid
	}
	if min(img.Width, img.Height) < model.PhotoMinSidePx || max(img.Width, img.Height) > model.MaxDimensionPx {
		return imageproc.Image{}, model.ErrPhotoInvalid
	}
	if err := u.d.Objects.Put(ctx, key, img.Data, img.ContentType); err != nil {
		return imageproc.Image{}, err
	}
	return img, nil
}
