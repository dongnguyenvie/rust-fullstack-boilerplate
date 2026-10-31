// Package biz is selfie verification (MOD-60..69): a request with a random pose, the selfie
// upload and submission, the automated face check, the moderator queue and decision, the badge
// (PRO-131) and the purge of selfies, one file per use case.
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/events"
	"api/component/faceverify"
	"api/component/imageproc"
	"api/internal/enum"
	modbiz "api/module/moderation/biz"
	"api/module/moderation/model"
	photosport "api/module/photos/port"
)

// Store is the verification storage: every use case's store (storage.Store implements it).
type Store interface {
	StartVerificationStore
	CreateVerificationUploadStore
	SubmitVerificationStore
	MyVerificationStore
	DeciderStore
	VerificationQueueStore
	ReviewVerificationStore
	PurgeSelfiesStore
	OnPurgedStore
	VerificationOutcomeStore
	// gen:store
}

// Config is the verification part of the environment (MOD-68).
type Config struct {
	AutoApprove   bool
	AutoApproveAt float64
}

// Objects reads whole objects of the bucket.
type Objects interface {
	Get(ctx context.Context, key string) ([]byte, error)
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

// Auditor writes the admin audit entry of a decision.
type Auditor interface {
	Record(ctx context.Context, e model.AuditEntry) error
}

// Members are the account states of members (users), as the moderation module reads them.
type Members interface {
	States(ctx context.Context, ids []string) (map[string]modbiz.AccountState, error)
}

// Photos are the member's approved photos: the references of a selfie and the main photo of the
// badge (photos).
type Photos interface {
	ApprovedPhotos(ctx context.Context, ids []string) ([]photosport.ModerationMedia, error)
	ApprovedPhotosOf(ctx context.Context, userID string) ([]photosport.ModerationMedia, error)
}

// Badges are the verified badge of a profile (profiles); with the ctx of a decision they join its
// transaction.
type Badges interface {
	VerificationBadge(ctx context.Context, userID string) (verifiedAt *time.Time, photoIDs []string, err error)
	SetVerified(ctx context.Context, userID string, at time.Time, photoIDs []string) error
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock   clock.Clock
	Log     *slog.Logger
	Events  events.Publisher
	Images  imageproc.Processor
	Faces   faceverify.Verifier
	Objects Objects
	Signer  Signer
	Config  Config

	Claims  Claims
	Audit   Auditor
	Members Members
	Photos  Photos
	Badges  Badges
	Files   Files
}
