// Package uploadprovider is object storage through presigned URLs. Keys passed in are logical
// (no S3_KEY_PREFIX); the implementation adds the prefix. Implementations live in sub-packages (s3/).
package uploadprovider

import (
	"context"
	"errors"
	"time"
)

// ErrNotFound is returned by Head for a missing object.
var ErrNotFound = errors.New("upload: object not found")

// PutRequest is what the client needs to upload directly.
type PutRequest struct {
	URL       string
	Method    string
	Headers   map[string]string
	ExpiresAt time.Time
}

// ObjectInfo is the metadata of a stored object.
type ObjectInfo struct {
	Size        int64
	ContentType string
	ETag        string
}

// Provider presigns uploads and downloads and manages objects.
type Provider interface {
	PresignPut(ctx context.Context, key, contentType string, size int64, ttl time.Duration) (PutRequest, error)
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
	Head(ctx context.Context, key string) (ObjectInfo, error)
	Delete(ctx context.Context, key string) error
	// Get reads a whole object.
	Get(ctx context.Context, key string) ([]byte, error)
	// Put writes a whole object.
	Put(ctx context.Context, key string, data []byte, contentType string) error
	// Copy copies an object inside the bucket.
	Copy(ctx context.Context, srcKey, dstKey string) error
	// Bucket is the bucket the keys live in.
	Bucket() string
}
