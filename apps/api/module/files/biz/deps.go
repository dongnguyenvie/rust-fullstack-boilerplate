// Package biz is the use cases of the files module, one file each: the presign, confirm and attach
// flow of uploads, the reads other modules use, and the orphan cleanup.
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/uploadprovider"
)

// Store is the files storage: every use case's store (storage.Store implements it).
type Store interface {
	// InTx runs fn in a transaction (a savepoint inside one), ENG-489.
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	CreatePresignedUploadStore
	ConfirmUploadStore
	GetFileStore
	AttachStore
	ReleaseStore
	ReadURLStore
	CleanupOrphansStore
	// gen:store
}

// Deps are the components and settings the use cases share.
type Deps struct {
	Clock   clock.Clock
	Log     *slog.Logger
	Uploads uploadprovider.Provider
	// PublicURL, KeyPrefix and TTL come from S3_PUBLIC_URL, S3_KEY_PREFIX and S3_PRESIGN_TTL_S.
	PublicURL string
	KeyPrefix string
	TTL       time.Duration
}
