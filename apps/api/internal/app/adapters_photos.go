package app

import (
	"context"
	"errors"
	"time"

	"api/component/uploadprovider"
	"api/internal/enum"
	filesport "api/module/files/port"
	photosbiz "api/module/photos/biz"
	photosport "api/module/photos/port"
	usersport "api/module/users/port"
)

// photosLate holds the providers photos is built before (users counts photos: photos ↔ users;
// safety reads photos: photos ↔ safety); modules.go sets them once those are built, and every call
// happens after startup.
type photosLate struct {
	users  usersport.Members
	blocks interface {
		IsBlockedEitherWay(ctx context.Context, x, y string) (bool, error)
	}
}

// photosMembers tells photos whether a member's gallery may be read (PHO-9).
type photosMembers struct{ late *photosLate }

func (m photosMembers) Visible(ctx context.Context, userID string) (bool, error) {
	mem, ok, err := m.late.users.MemberByID(ctx, userID)
	if err != nil || !ok {
		return false, err
	}
	switch enum.MemberStatus(mem.Status) {
	case enum.MemberStatusSuspended, enum.MemberStatusBanned, enum.MemberStatusDeleted:
		return false, nil
	}
	return true, nil
}

// photosBlocks gives photos the block check of safety.
type photosBlocks struct{ late *photosLate }

func (b photosBlocks) IsBlockedEitherWay(ctx context.Context, x, y string) (bool, error) {
	return b.late.blocks.IsBlockedEitherWay(ctx, x, y)
}

// photosFiles gives photos the files module (presign, confirm with the object key, attach, release).
// TODO(BP-1.13): files port.Upload carries no Headers yet; PHO-3 returns them.
type photosFiles struct{ f filesport.Files }

func (p photosFiles) Presign(ctx context.Context, userID string, in photosbiz.UploadRequest) (photosbiz.UploadSlot, error) {
	up, err := p.f.Presign(ctx, userID, filesport.PresignInput{
		Filename: in.Filename, ContentType: in.ContentType, FileSize: in.Size, FeatureType: in.FeatureType,
	})
	return photosbiz.UploadSlot{FileID: up.File.ID, URL: up.UploadURL, ExpiresAt: up.ExpiresAt}, err
}

func (p photosFiles) Confirm(ctx context.Context, fileID, userID string) (photosbiz.UploadedFile, error) {
	f, err := p.f.Confirm(ctx, fileID, userID)
	return photosbiz.UploadedFile{
		ID: f.ID, Key: f.StorageKey, Bucket: f.Bucket, ContentType: f.ContentType, Size: f.Size, FeatureType: f.FeatureType,
	}, err
}

func (p photosFiles) Attach(ctx context.Context, fileID, userID string) (bool, error) {
	return p.f.Attach(ctx, fileID, userID)
}

func (p photosFiles) Release(ctx context.Context, fileID string) error {
	return p.f.Release(ctx, fileID)
}

// photosObjects gives photos the whole-object reads and writes of the upload provider, which the
// offline runtime (cmd/openapi, the checks) does not have: a confirm or an export then fails.
type photosObjects struct{ uploads uploadprovider.Provider }

var errPhotosNoUploads = errors.New("photos: no upload provider")

func (o photosObjects) Get(ctx context.Context, key string) ([]byte, error) {
	if o.uploads == nil {
		return nil, errPhotosNoUploads
	}
	return o.uploads.Get(ctx, key)
}

func (o photosObjects) Put(ctx context.Context, key string, data []byte, contentType string) error {
	if o.uploads == nil {
		return errPhotosNoUploads
	}
	return o.uploads.Put(ctx, key, data, contentType)
}

// photosNoModeration stands in for the photo reads moderation's screening and selfie verification
// still ask: photos has no screening step any more, so nothing is pending, approved or rewritten.
// TODO(BP-1.6): goes with the screening and verification providers.
type photosNoModeration struct{}

func (photosNoModeration) NormalizeOriginal(context.Context, []byte) (photosport.NormalizedImage, error) {
	return photosport.NormalizedImage{}, errors.New("photos: no screening step")
}

func (photosNoModeration) RemoveRejected(context.Context, string) (bool, error) { return false, nil }
func (photosNoModeration) RemoveRejectedVideo(context.Context, string) (bool, error) {
	return false, nil
}
func (photosNoModeration) IsMainPhoto(context.Context, string) (bool, error) { return false, nil }

func (photosNoModeration) RewriteOriginal(context.Context, string, string, string, int, int, int) error {
	return nil
}

func (photosNoModeration) SetModerationStatus(context.Context, string, bool, enum.PhotoModerationStatus, *string, time.Time) (string, error) {
	return "", nil
}

func (photosNoModeration) PendingMedia(context.Context, bool, time.Time, string, int) ([]photosport.ModerationMedia, error) {
	return nil, nil
}

func (photosNoModeration) ApprovedMedia(context.Context, string) ([]photosport.ModerationMedia, error) {
	return nil, nil
}

func (photosNoModeration) ApprovedPhotos(context.Context, []string) ([]photosport.ModerationMedia, error) {
	return nil, nil
}

func (photosNoModeration) ApprovedPhotosOf(context.Context, string) ([]photosport.ModerationMedia, error) {
	return nil, nil
}
