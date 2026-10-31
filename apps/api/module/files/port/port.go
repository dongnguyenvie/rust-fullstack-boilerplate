// Package port is what other modules may use of the files module.
package port

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/files/biz"
	"api/module/files/model"
)

// File is the view of a file other modules need.
type File struct {
	ID          string
	FeatureType enum.FileFeatureType
	Status      enum.FileStatus
	// StorageKey, Bucket, ContentType and Size describe the stored object.
	StorageKey  string
	Bucket      string
	ContentType string
	Size        int
}

// PresignInput asks for an upload slot.
type PresignInput struct {
	Filename    string
	ContentType string
	FileSize    int
	FeatureType enum.FileFeatureType
}

// Upload is a new PENDING file and where to PUT it.
type Upload struct {
	File      File
	UploadURL string
	// Headers are the headers the PUT must send (PHO-3).
	Headers   map[string]string
	ExpiresIn int
	ExpiresAt time.Time
}

// Files is the files module for other modules.
type Files interface {
	// Presign makes a private upload slot for the user.
	Presign(ctx context.Context, userID string, in PresignInput) (Upload, error)
	// Confirm confirms an upload of the user.
	Confirm(ctx context.Context, id, userID string) (File, error)
	// Get returns a file of the user (a not-found error otherwise).
	Get(ctx context.Context, id, userID string) (File, error)
	// Attach claims a confirmed upload of the user; false when it is not theirs or not UPLOADED.
	Attach(ctx context.Context, id, userID string) (bool, error)
	// Release hands an attached file back to the orphan cleanup.
	Release(ctx context.Context, id string) error
	// ReadURL is a signed GET URL valid for ttl; "" when the file no longer exists.
	ReadURL(ctx context.Context, id string, ttl time.Duration) (string, error)
}

var _ Files = (*Adapter)(nil)

// Adapter answers other modules from the files use cases.
type Adapter struct {
	presign *biz.CreatePresignedUpload
	confirm *biz.ConfirmUpload
	get     *biz.GetFile
	attach  *biz.Attach
	release *biz.Release
	readURL *biz.ReadURL
}

// New wraps the use cases.
func New(presign *biz.CreatePresignedUpload, confirm *biz.ConfirmUpload, get *biz.GetFile,
	attach *biz.Attach, release *biz.Release, readURL *biz.ReadURL) *Adapter {
	return &Adapter{presign: presign, confirm: confirm, get: get, attach: attach, release: release, readURL: readURL}
}

func view(f model.File) File {
	return File{
		ID: f.ID, FeatureType: f.FeatureType, Status: f.Status,
		StorageKey: f.StorageKey, Bucket: f.Bucket, ContentType: f.ContentType, Size: f.Size,
	}
}

// Presign implements Files.
func (a *Adapter) Presign(ctx context.Context, userID string, in PresignInput) (Upload, error) {
	r, err := a.presign.Run(ctx, userID, biz.PresignInput{
		Filename: in.Filename, ContentType: in.ContentType, FileSize: in.FileSize, FeatureType: in.FeatureType,
	})
	if err != nil {
		return Upload{}, err
	}
	return Upload{File: view(r.File), UploadURL: r.UploadURL, Headers: r.Headers, ExpiresIn: r.ExpiresIn, ExpiresAt: r.ExpiresAt}, nil
}

// Confirm implements Files.
func (a *Adapter) Confirm(ctx context.Context, id, userID string) (File, error) {
	f, err := a.confirm.Run(ctx, id, userID)
	return view(f), err
}

// Get implements Files.
func (a *Adapter) Get(ctx context.Context, id, userID string) (File, error) {
	f, err := a.get.Run(ctx, id, userID)
	return view(f), err
}

// Attach implements Files.
func (a *Adapter) Attach(ctx context.Context, id, userID string) (bool, error) {
	return a.attach.Run(ctx, id, userID)
}

// Release implements Files.
func (a *Adapter) Release(ctx context.Context, id string) error { return a.release.Run(ctx, id) }

// ReadURL implements Files.
func (a *Adapter) ReadURL(ctx context.Context, id string, ttl time.Duration) (string, error) {
	return a.readURL.Run(ctx, id, ttl)
}
