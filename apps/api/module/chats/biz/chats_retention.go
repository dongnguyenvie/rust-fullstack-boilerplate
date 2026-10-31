package biz

import (
	"context"
	"time"

	"api/module/chats/model"
)

// ChatsRetentionStore is what the retention job needs from storage.
type ChatsRetentionStore interface {
	// UnsentToScrub returns up to limit messages unsent before cutoff and not scrubbed yet.
	UnsentToScrub(ctx context.Context, cutoff time.Time, limit int) ([]model.Message, error)
	// ScrubMessages clears the content of messages and sets scrubbed_at.
	ScrubMessages(ctx context.Context, ids []string, at time.Time) error
	// ClosedBefore returns up to limit conversations closed before cutoff.
	ClosedBefore(ctx context.Context, cutoff time.Time, limit int) ([]string, error)
	// MessageFiles returns the photo and voice file ids of the conversations' messages.
	MessageFiles(ctx context.Context, conversationIDs []string) ([]string, error)
	// DeleteConversations hard-deletes conversations (members, messages and calls cascade).
	DeleteConversations(ctx context.Context, ids []string) error
}

// ChatsRetention is the housekeeping.chats-retention job, daily: CHA-27 then CHA-93, one batch
// of each a run.
type ChatsRetention struct {
	store ChatsRetentionStore
	d     Deps
}

// NewChatsRetention returns the job's use case.
func NewChatsRetention(store ChatsRetentionStore, d Deps) *ChatsRetention {
	return &ChatsRetention{store: store, d: d}
}

// Run purges closed conversations, then scrubs unsent content.
func (u *ChatsRetention) Run(ctx context.Context) error {
	purged, err := u.purgeClosed(ctx)
	if err != nil {
		return err
	}
	scrubbed, err := u.scrubUnsent(ctx)
	if err != nil {
		return err
	}
	if purged+scrubbed > 0 {
		u.d.Log.InfoContext(ctx, "chats: retention", "purgedConversations", purged, "scrubbedMessages", scrubbed)
	}
	return nil
}

// scrubUnsent is CHA-93: unsent content older than 180 days is cleared and its file released;
// evidence snapshots taken before keep their own copy.
func (u *ChatsRetention) scrubUnsent(ctx context.Context) (int, error) {
	now := u.d.Clock.Now()
	rows, err := u.store.UnsentToScrub(ctx, now.Add(-model.UnsentRetention), model.RetentionBatch)
	if err != nil || len(rows) == 0 {
		return 0, err
	}
	ids := make([]string, len(rows))
	for i, m := range rows {
		ids[i] = m.ID
		for _, f := range []*string{m.PhotoFileID, m.VoiceFileID} {
			if f != nil {
				if err := u.d.Files.Release(ctx, *f); err != nil {
					return 0, err
				}
			}
		}
	}
	return len(ids), u.store.ScrubMessages(ctx, ids, now)
}

// purgeClosed is CHA-27: hard-deletes conversations closed more than 180 days ago, and releases
// their photo and voice files.
func (u *ChatsRetention) purgeClosed(ctx context.Context) (int, error) {
	ids, err := u.store.ClosedBefore(ctx, u.d.Clock.Now().Add(-model.Retention), model.RetentionBatch)
	if err != nil || len(ids) == 0 {
		return 0, err
	}
	files, err := u.store.MessageFiles(ctx, ids)
	if err != nil {
		return 0, err
	}
	for _, f := range files {
		if err := u.d.Files.Release(ctx, f); err != nil {
			return 0, err
		}
	}
	return len(ids), u.store.DeleteConversations(ctx, ids)
}
