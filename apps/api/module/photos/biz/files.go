package biz

import (
	"context"
	"time"

	"api/internal/enum"
)

// UploadRequest asks the files module for a private upload slot.
type UploadRequest struct {
	Filename    string
	ContentType string
	Size        int
	FeatureType enum.FileFeatureType
}

// UploadSlot is a PENDING file and where the client PUTs it.
type UploadSlot struct {
	FileID    string
	URL       string
	Headers   map[string]string
	ExpiresAt time.Time
}

// UploadedFile is a confirmed upload: the object exists with the declared size and type.
type UploadedFile struct {
	ID          string
	Key         string
	Bucket      string
	ContentType string
	Size        int
	FeatureType enum.FileFeatureType
}

// Files is what photos asks of the files module (presign, confirm, attach, release).
type Files interface {
	Presign(ctx context.Context, userID string, in UploadRequest) (UploadSlot, error)
	Confirm(ctx context.Context, fileID, userID string) (UploadedFile, error)
	// Attach claims a confirmed upload; false when it is not the member's or not UPLOADED.
	Attach(ctx context.Context, fileID, userID string) (bool, error)
	// Release hands an attached file back to the orphan cleanup, which deletes the object.
	Release(ctx context.Context, fileID string) error
}

// Members is what photos asks of the users module.
type Members interface {
	// Visible reports a member whose gallery others may read: it exists and is not suspended,
	// banned or deleted (PHO-9).
	Visible(ctx context.Context, userID string) (bool, error)
}

// BlockChecker is what photos asks of the safety module (PHO-9, SAF-40).
type BlockChecker interface {
	// IsBlockedEitherWay reports a block between a and b.
	IsBlockedEitherWay(ctx context.Context, a, b string) (bool, error)
}

// Objects reads and writes whole objects of the bucket (the normalized originals, the export).
type Objects interface {
	Get(ctx context.Context, key string) ([]byte, error)
	Put(ctx context.Context, key string, data []byte, contentType string) error
}

// releaseFile hands a file to the orphan cleanup; a failure is logged (the cleanup also finds
// files no live row points at).
func releaseFile(ctx context.Context, d Deps, fileID string) {
	if fileID == "" {
		return
	}
	if err := d.Files.Release(ctx, fileID); err != nil {
		d.Log.WarnContext(ctx, "photos: release file failed", "fileId", fileID, "err", err)
	}
}
