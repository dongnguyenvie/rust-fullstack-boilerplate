package biz

import (
	"context"
	"path"
	"regexp"
	"strings"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/files/model"
)

// CreatePresignedUploadStore is what CreatePresignedUpload needs from storage.
type CreatePresignedUploadStore interface {
	Create(ctx context.Context, f model.File) error
}

// PresignInput is a request for an upload slot.
type PresignInput struct {
	Filename    string
	Folder      string
	ContentType string
	FileSize    int
	FeatureType enum.FileFeatureType
	IsPublic    bool
	// ExpiresIn is the lifetime of the upload URL in seconds; 0 uses the default.
	ExpiresIn int
}

// Presigned is the new file row and where the client PUTs the bytes.
type Presigned struct {
	File      model.File
	UploadURL string
	Method    string
	Headers   map[string]string
	ExpiresIn int
	ExpiresAt time.Time
}

var photoFeatures = []enum.FileFeatureType{
	enum.FileFeatureTypeProfilePhoto, enum.FileFeatureTypeChatPhoto,
	enum.FileFeatureTypeVerificationSelfie, enum.FileFeatureTypeSupportScreenshot,
}

func has(list []enum.FileFeatureType, f enum.FileFeatureType) bool {
	for _, x := range list {
		if x == f {
			return true
		}
	}
	return false
}

var unsafeName = regexp.MustCompile(`[^a-zA-Z0-9._-]+`)

// fileFolder is `files/<userId>/<featureType>[/<folder>]`, the user-scoped prefix a purge finds.
func fileFolder(userID string, feature enum.FileFeatureType, folder string) string {
	p := "files/" + userID + "/" + strings.ToLower(string(feature))
	if folder != "" {
		p += "/" + folder
	}
	return p
}

// CreatePresignedUpload checks the request against the limits of its feature, writes a PENDING
// row and presigns the PUT (CFS flow, step 1).
type CreatePresignedUpload struct {
	store CreatePresignedUploadStore
	d     Deps
}

// NewCreatePresignedUpload returns the use case.
func NewCreatePresignedUpload(store CreatePresignedUploadStore, d Deps) *CreatePresignedUpload {
	return &CreatePresignedUpload{store: store, d: d}
}

// Run writes the PENDING row and presigns the PUT.
func (u *CreatePresignedUpload) Run(ctx context.Context, userID string, in PresignInput) (Presigned, error) {
	if !model.IsAcceptedType(in.FeatureType, in.ContentType) || in.FileSize < 1 || in.FileSize > model.UploadMaxBytes {
		return Presigned{}, model.ErrFileInvalid
	}
	maxBytes := model.PhotoMaxBytes
	switch in.FeatureType { //nolint:exhaustive // the other features keep the photo cap
	case enum.FileFeatureTypeSupportScreenshot:
		maxBytes = model.SupportScreenshotMaxBytes
	case enum.FileFeatureTypeProfileVideo:
		maxBytes = model.ProfileVideoMaxBytes
	}
	if (has(photoFeatures, in.FeatureType) || in.FeatureType == enum.FileFeatureTypeProfileVideo) && in.FileSize > maxBytes {
		return Presigned{}, model.ErrFileInvalid
	}
	if has(photoFeatures, in.FeatureType) && !contains(model.PhotoTypes, in.ContentType) {
		return Presigned{}, model.ErrFileInvalid
	}
	isPublic := in.IsPublic && model.CanBePublic(in.FeatureType)

	ttl := u.d.TTL
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	if in.ExpiresIn > 0 {
		ttl = time.Duration(in.ExpiresIn) * time.Second
	}
	id := ids.New()
	ext := unsafeName.ReplaceAllString(path.Ext(in.Filename), "")
	key := fileFolder(userID, in.FeatureType, in.Folder) + "/" + id + ext
	put, err := u.d.Uploads.PresignPut(ctx, key, in.ContentType, int64(in.FileSize), ttl)
	if err != nil {
		return Presigned{}, err
	}
	f := model.File{
		ID: id, OwnerUserID: userID, StorageKey: key, Bucket: u.d.Uploads.Bucket(),
		OriginalName: in.Filename, ContentType: in.ContentType, Size: in.FileSize,
		FeatureType: in.FeatureType, IsPublic: isPublic, Status: enum.FileStatusPending,
	}
	if in.Folder != "" {
		f.Folder = &in.Folder
	}
	if err := u.store.Create(ctx, f); err != nil {
		return Presigned{}, err
	}
	return Presigned{
		File: f, UploadURL: put.URL, Method: put.Method, Headers: put.Headers,
		ExpiresIn: int(ttl.Seconds()), ExpiresAt: put.ExpiresAt,
	}, nil
}

func contains(list []string, v string) bool {
	for _, s := range list {
		if s == v {
			return true
		}
	}
	return false
}
