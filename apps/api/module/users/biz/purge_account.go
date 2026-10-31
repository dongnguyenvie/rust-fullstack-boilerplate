package biz

import (
	"context"
	"encoding/json"

	"api/component/queue"
	"api/internal/enum"
	"api/module/users/model"
)

// PurgeAccountStore is what the purge needs from storage.
type PurgeAccountStore interface {
	MyAccountStore
	// InTx runs fn in a transaction (a savepoint inside one).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// ExportsOf lists the member's data export rows.
	ExportsOf(ctx context.Context, userID string) ([]model.DataExport, error)
	// PurgeUser deletes the data export rows, passport and its recents, and anonymises the users
	// row into a tombstone; the sessions, identities and consents go through Deps.Identities.
	PurgeUser(ctx context.Context, userID string) error
}

// PurgeAccount is the users.purge-account job, 30 days after deletion (ACC-61). The users row stays
// as an anonymised tombstone so reports, ban-list entries, underage blocks and audit rows keep
// their reference; modules owning other member data (photos, files, swipes, push tokens,
// messages) listen to users.purged (registry.go). Idempotent: a retry finishes the rest.
type PurgeAccount struct {
	store PurgeAccountStore
	d     Deps
	sched purgeScheduler
}

// NewPurgeAccount returns the use case.
func NewPurgeAccount(store PurgeAccountStore, d Deps) *PurgeAccount {
	return &PurgeAccount{store: store, d: d, sched: purgeScheduler{d}}
}

// Run purges the member of the job payload.
func (u *PurgeAccount) Run(ctx context.Context, payload []byte) error {
	var j purgeJob
	if err := json.Unmarshal(payload, &j); err != nil {
		return queue.Permanent(err)
	}
	m, err := u.store.FindUser(ctx, j.UserID)
	if err != nil {
		return err
	}
	// Restored, already purged, or never deleted: nothing to do.
	if m == nil || m.Status != string(enum.MemberStatusDeleted) || m.PurgedAt != nil || m.PurgeAfter == nil {
		return nil
	}
	if m.PurgeAfter.After(u.d.Clock.Now()) {
		// Ran early (deleted, restored and deleted again): wait for the current date.
		return u.sched.schedulePurge(ctx, m.ID, *m.PurgeAfter)
	}
	// Storage first: once the rows are gone nothing points at the objects any more.
	if err := u.deleteExportFiles(ctx, m.ID); err != nil {
		return err
	}
	// ACC-61: users.purged commits with the purge, so a crash never leaves the other modules'
	// rows behind (the purge is idempotent and a retry finds the member already purged).
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.d.Identities.PurgeMember(ctx, m.ID); err != nil {
			return err
		}
		if err := u.store.PurgeUser(ctx, m.ID); err != nil {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicPurged, model.LifecycleEvent{UserID: m.ID})
	})
	if err != nil {
		return err
	}
	u.d.Log.InfoContext(ctx, "account_purged", "userId", m.ID)
	return nil
}

// deleteExportFiles removes every export file of the member before the purge drops the rows.
func (u *PurgeAccount) deleteExportFiles(ctx context.Context, userID string) error {
	rows, err := u.store.ExportsOf(ctx, userID)
	if err != nil {
		return err
	}
	for _, r := range rows {
		if r.StorageKey != nil {
			if err := u.d.Uploads.Delete(ctx, *r.StorageKey); err != nil {
				return err
			}
		}
	}
	return nil
}
