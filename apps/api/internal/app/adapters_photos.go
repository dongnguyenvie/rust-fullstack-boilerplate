package app

import (
	"context"
	"errors"

	"api/component/uploadprovider"
	filesport "api/module/files/port"
	photosbiz "api/module/photos/biz"
	usersport "api/module/users/port"
)

// photosLate holds the users members photos is built before (users counts photos: photos ↔
// users); modules.go sets it once users is built, and every call happens after startup.
type photosLate struct{ users usersport.Members }

// photosMembers tells photos whether a member is past onboarding.
type photosMembers struct{ late *photosLate }

func (m photosMembers) OnboardingCompleted(ctx context.Context, userID string) (bool, error) {
	a, ok, err := m.late.users.Account(ctx, userID)
	return ok && a.OnboardingDone, err
}

// photosFiles gives photos the files module (presign, confirm with the object key, attach, release).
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
// offline runtime (cmd/openapi, the checks) does not have: a blur or an export then fails.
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
