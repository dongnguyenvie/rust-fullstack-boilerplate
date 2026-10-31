package biz

import (
	"context"
	"time"

	"api/module/moderation/model"
)

// selfiesPurgedMax is how many selfies one daily run deletes.
const selfiesPurgedMax = 200

// PurgeSelfiesStore is what the purge needs from storage.
type PurgeSelfiesStore interface {
	DeleteStartedVerifications(ctx context.Context, userID string, before *time.Time) error
	SelfiesDue(ctx context.Context, before time.Time, limit int) ([]model.Verification, error)
	SelfieStore
}

// SelfieStore records a deleted selfie.
type SelfieStore interface {
	MarkSelfieDeleted(ctx context.Context, requestID string, at time.Time) error
}

// PurgeSelfies drops stale STARTED requests and deletes the selfie 30 days after the decision
// (MOD-67); the request row stays for the audit trail. The 03:30 schedule runs it.
type PurgeSelfies struct {
	store PurgeSelfiesStore
	d     Deps
}

// NewPurgeSelfies returns the use case.
func NewPurgeSelfies(store PurgeSelfiesStore, d Deps) *PurgeSelfies {
	return &PurgeSelfies{store: store, d: d}
}

// Run purges what is due.
func (u *PurgeSelfies) Run(ctx context.Context) error {
	now := u.d.Clock.Now()
	cutoff := now.Add(-model.StartedVerificationTTL)
	if err := u.store.DeleteStartedVerifications(ctx, "", &cutoff); err != nil {
		return err
	}
	due, err := u.store.SelfiesDue(ctx, now.Add(-model.SelfieRetention), selfiesPurgedMax)
	if err != nil {
		return err
	}
	for i := range due {
		deleteSelfie(ctx, u.store, u.d, &due[i])
	}
	return nil
}

// deleteSelfie deletes the selfie object of a request, hands its file back and records it; a
// failure is logged.
func deleteSelfie(ctx context.Context, store SelfieStore, d Deps, v *model.Verification) {
	if v.StorageKey != nil && v.SelfieDeletedAt == nil {
		if err := d.Signer.Delete(ctx, *v.StorageKey); err != nil {
			d.Log.WarnContext(ctx, "moderation: deleting a selfie failed", "requestId", v.ID, "err", err)
			return
		}
		if v.FileID != nil {
			if err := d.Files.Release(ctx, *v.FileID); err != nil {
				d.Log.WarnContext(ctx, "moderation: releasing a selfie file failed", "requestId", v.ID, "err", err)
			}
		}
	}
	now := d.Clock.Now()
	v.SelfieDeletedAt = &now
	if err := store.MarkSelfieDeleted(ctx, v.ID, now); err != nil {
		d.Log.WarnContext(ctx, "moderation: recording a selfie deletion failed", "requestId", v.ID, "err", err)
	}
}
