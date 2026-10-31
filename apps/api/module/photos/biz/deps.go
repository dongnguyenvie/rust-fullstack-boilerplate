// Package biz holds the photos use cases, one file each: profile photos (PRO-20..27), the profile
// video (PRO-150..154), the blurred likes-you copies (MAT-27) and the hand-off to moderation (MOD-3).
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/events"
	"api/component/imageproc"
	"api/component/uploadprovider"
)

// Store is the photos storage: every use case's store (storage.Store implements it).
type Store interface {
	MyPhotosStore
	CreatePhotoUploadStore
	ConfirmPhotoUploadStore
	ReorderPhotosStore
	DeletePhotoStore
	RemoveRejectedStore
	CompactPositionsStore
	MyVideoStore
	ConfirmVideoUploadStore
	DeleteVideoStore
	RemoveRejectedVideoStore
	VisiblePhotosStore
	VisibleVideosStore
	AdminPhotosStore
	LivePhotosStore
	PhotoCountsStore
	ExportStore
	DiscoveryReadStore
	ModerationReadsStore
	// gen:store
}

// TxStore is a transaction on one member's photo set: InTx runs fn in a transaction (a savepoint
// inside one), and Lock takes the advisory lock of key inside it, so two writes on one member's
// set never interleave (no duplicate or gapped position). ctx passed to fn carries the
// transaction (ENG-489).
type TxStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	Lock(ctx context.Context, key string) error
}

// Signer is the part of the upload provider photos uses directly.
type Signer interface {
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
	Head(ctx context.Context, key string) (uploadprovider.ObjectInfo, error)
	Delete(ctx context.Context, key string) error
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock  clock.Clock
	Log    *slog.Logger
	Events events.Publisher
	Signer Signer
	Images imageproc.Processor
	// CDNURL, when set, makes photo and video URLs <CDNURL>/<key> instead of signed (PHOTO_CDN_URL).
	CDNURL string

	Files   Files
	Members Members
	Objects Objects
}

func photoLock(userID string) string { return "photos:" + userID }
func videoLock(userID string) string { return "videos:" + userID }
