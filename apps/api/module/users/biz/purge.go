package biz

import (
	"context"
	"encoding/json"

	"api/component/queue"
	"api/internal/enum"
	"api/module/users/model"
)

// PurgeStore removes the account data the users and auth tables hold (ACC-61).
type PurgeStore interface {
	// PurgeUser deletes the sessions, identities, consents, data export rows, passport and its
	// recents, and anonymises the users row into a tombstone, in one transaction.
	PurgeUser(ctx context.Context, userID string) error
}

// RunPurge is the users.purge-account job, 30 days after deletion (ACC-61). The users row stays as
// an anonymised tombstone so reports, ban-list entries, underage blocks and audit rows keep
// their reference; modules owning other member data (photos, files, swipes, push tokens,
// messages) listen to users.purged (registry.go). Idempotent: a retry finishes the rest.
func (s *Service) RunPurge(ctx context.Context, payload []byte) error {
	var j purgeJob
	if err := json.Unmarshal(payload, &j); err != nil {
		return queue.Permanent(err)
	}
	u, err := s.Store.FindUser(ctx, j.UserID)
	if err != nil {
		return err
	}
	// Restored, already purged, or never deleted: nothing to do.
	if u == nil || u.Status != string(enum.MemberStatusDeleted) || u.PurgedAt != nil || u.PurgeAfter == nil {
		return nil
	}
	if u.PurgeAfter.After(s.Clock.Now()) {
		// Ran early (deleted, restored and deleted again): wait for the current date.
		return s.schedulePurge(ctx, u.ID, *u.PurgeAfter)
	}
	// Storage first: once the rows are gone nothing points at the objects any more.
	if err := s.deleteExportFiles(ctx, u.ID); err != nil {
		return err
	}
	// ACC-61: users.purged commits with the purge, so a crash never leaves the other modules'
	// rows behind (the purge is idempotent and a retry finds the member already purged).
	err = s.Store.InTx(ctx, func(ctx context.Context) error {
		if err := s.Store.PurgeUser(ctx, u.ID); err != nil {
			return err
		}
		return s.Events.Publish(ctx, model.TopicPurged, model.LifecycleEvent{UserID: u.ID})
	})
	if err != nil {
		return err
	}
	s.Log.InfoContext(ctx, "account_purged", "userId", u.ID)
	return nil
}

// RunPurgeSweep is the hourly users.purge-sweep schedule (ACC-108).
func (s *Service) RunPurgeSweep(ctx context.Context, _ []byte) error {
	n, err := s.RequeueOverduePurges(ctx)
	if n > 0 {
		s.Log.InfoContext(ctx, "purges requeued", "count", n)
	}
	return err
}
