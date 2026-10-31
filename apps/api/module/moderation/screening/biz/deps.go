// Package biz is the screening of profile photos, chat photos and the profile video (MOD-1..11,
// MOD-71..74, MOD-91): the queued screening job, the photo queue and a moderator's decision, the
// sweep of lost jobs and the purge of rejected images, one file per use case.
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/events"
	"api/component/imageproc"
	"api/component/queue"
	"api/component/screening"
	"api/internal/enum"
	modbiz "api/module/moderation/biz"
	"api/module/moderation/model"
)

// Store is the screening storage: every use case's store (storage.Store implements it).
type Store interface {
	ScreeningsStore
	DeciderStore
	ScreenStore
	PhotoQueueStore
	ReviewPhotoStore
	SweepScreeningStore
	PurgeRejectedStore
	PhotoScreeningsStore
	// gen:store
}

// Config is the screening part of the environment (MOD-4).
type Config struct {
	RejectAt     float64
	ReviewAt     float64
	RejectLabels []string
}

// Objects reads, writes and copies whole objects of the bucket.
type Objects interface {
	Get(ctx context.Context, key string) ([]byte, error)
	Put(ctx context.Context, key string, data []byte, contentType string) error
	Copy(ctx context.Context, srcKey, dstKey string) error
}

// Signer signs reads of an object and deletes it.
type Signer interface {
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
	Delete(ctx context.Context, key string) error
}

// Claims are the moderators' holds on queue items (MOD-12), kept by the moderation queues.
type Claims interface {
	// AssertFree refuses a decision on an item someone else holds a live claim on.
	AssertFree(ctx context.Context, moderatorID string, typ enum.QueueItemType, itemIDs []string) error
	// ClaimsFor are the live claims on items, by item id.
	ClaimsFor(ctx context.Context, typ enum.QueueItemType, itemIDs []string) (map[string]modbiz.Claim, error)
	// DropClaims frees decided items; with the ctx of a transaction it joins it.
	DropClaims(ctx context.Context, typ enum.QueueItemType, itemIDs []string) error
}

// Auditor writes the admin audit entry of a moderator's decision.
type Auditor interface {
	Record(ctx context.Context, e model.AuditEntry) error
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock   clock.Clock
	Log     *slog.Logger
	Events  events.Publisher
	Jobs    queue.Enqueuer
	Images  imageproc.Processor
	Photo   screening.Photo
	Video   screening.Video
	Objects Objects
	Signer  Signer
	Config  Config

	Claims        Claims
	Audit         Auditor
	Originals     Originals
	PhotoRows     PhotoRows
	MediaStatus   MediaStatus
	ChatPhotos    ChatPhotos
	Flags         Flags
	PendingMedia  PendingMedia
	ApprovedMedia ApprovedMedia
	Removals      Removals
}
