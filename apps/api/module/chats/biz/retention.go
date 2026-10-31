package biz

import (
	"context"
	"time"

	"api/component/queue"
	"api/module/chats/model"
)

type retentionStore interface {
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

// HandleRetention is the housekeeping.chats-retention job: CHA-27 then CHA-93.
func (s *Service) HandleRetention(ctx context.Context, _ queue.Job) error {
	purged, err := s.purgeClosed(ctx)
	if err != nil {
		return err
	}
	scrubbed, err := s.scrubUnsent(ctx)
	if err != nil {
		return err
	}
	if purged+scrubbed > 0 {
		s.log.InfoContext(ctx, "chats: retention", "purgedConversations", purged, "scrubbedMessages", scrubbed)
	}
	return nil
}

// scrubUnsent is CHA-93: unsent content older than 180 days is cleared and its file released;
// evidence snapshots taken before keep their own copy.
func (s *Service) scrubUnsent(ctx context.Context) (int, error) {
	now := s.clock.Now()
	rows, err := s.store.UnsentToScrub(ctx, now.Add(-model.UnsentRetention), model.RetentionBatch)
	if err != nil || len(rows) == 0 {
		return 0, err
	}
	ids := make([]string, len(rows))
	for i, m := range rows {
		ids[i] = m.ID
		for _, f := range []*string{m.PhotoFileID, m.VoiceFileID} {
			if f != nil {
				if err := s.files.Release(ctx, *f); err != nil {
					return 0, err
				}
			}
		}
	}
	return len(ids), s.store.ScrubMessages(ctx, ids, now)
}

// purgeClosed is CHA-27: hard-deletes conversations closed more than 180 days ago, and releases
// their photo and voice files.
func (s *Service) purgeClosed(ctx context.Context) (int, error) {
	ids, err := s.store.ClosedBefore(ctx, s.clock.Now().Add(-model.Retention), model.RetentionBatch)
	if err != nil || len(ids) == 0 {
		return 0, err
	}
	files, err := s.store.MessageFiles(ctx, ids)
	if err != nil {
		return 0, err
	}
	for _, f := range files {
		if err := s.files.Release(ctx, f); err != nil {
			return 0, err
		}
	}
	return len(ids), s.store.DeleteConversations(ctx, ids)
}
