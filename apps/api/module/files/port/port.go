// Package port is what other modules may use of the files module.
package port

import (
	"context"
	"time"

	"api/internal/enum"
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
