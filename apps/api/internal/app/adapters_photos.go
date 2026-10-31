package app

import (
	"context"
	"errors"

	"api/component/uploadprovider"
	"api/internal/enum"
	filesport "api/module/files/port"
	photosbiz "api/module/photos/biz"
	usersport "api/module/users/port"
)

// photosLate holds the providers photos is built before (users counts photos: photos ↔ users;
// safety reads photos: photos ↔ safety); modules.go sets them once those are built, and every call
// happens after startup.
type photosLate struct {
	users  usersport.Members
	blocks interface {
		IsBlocked(ctx context.Context, x, y string) (bool, error)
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

func (b photosBlocks) IsBlocked(ctx context.Context, x, y string) (bool, error) {
	return b.late.blocks.IsBlocked(ctx, x, y)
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
