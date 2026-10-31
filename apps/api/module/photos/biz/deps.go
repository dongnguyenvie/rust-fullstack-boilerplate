// Package biz holds the photos use cases, one file each: the member gallery (PHO-1..11) and the
// first-photo read other modules use (PHO-12).
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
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
	MemberPhotosStore
	FirstPhotosStore
	GalleryPhotosStore
	AdminPhotosStore
	LivePhotosStore
	PhotoCountsStore
	ExportStore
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
	Signer Signer
	Images imageproc.Processor
	// CDNURL, when set, makes photo URLs <CDNURL>/<key> instead of signed (PHOTO_CDN_URL, PHO-10).
	CDNURL string

	Files   Files
	Members Members
	Blocks  BlockChecker
	Objects Objects
}

func photoLock(userID string) string { return "photos:" + userID }
