package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/chats/model"
)

// ResolvePhotoStore is what the screening result of a chat photo needs from storage.
type ResolvePhotoStore interface {
	ReaderStore
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// Message is a message by id (deleted ones included), or nil.
	Message(ctx context.Context, id string) (*model.Message, error)
	// SetPhotoStatus sets the screening result; deleted marks the message removed.
	SetPhotoStatus(ctx context.Context, id string, status enum.PhotoModerationStatus, deleted *time.Time) error
	// ApprovePhoto sets APPROVED and bumps the conversation, in one transaction.
	ApprovePhoto(ctx context.Context, id string) (model.Message, error)
}

// ResolvePhoto is CHA-8: the screening result of a chat photo, called by moderation (the port).
// An approved photo is delivered now; a rejected one is removed from history and its file
// released.
type ResolvePhoto struct {
	store  ResolvePhotoStore
	reader reader
	d      Deps
}

// NewResolvePhoto returns the use case.
func NewResolvePhoto(store ResolvePhotoStore, d Deps) *ResolvePhoto {
	return &ResolvePhoto{store: store, reader: newReader(store, d), d: d}
}

// Run applies the result to a photo still pending; anything else is a no-op.
func (u *ResolvePhoto) Run(ctx context.Context, messageID string, approved bool) error {
	m, err := u.store.Message(ctx, messageID)
	if err != nil || m == nil || m.PhotoStatus == nil || *m.PhotoStatus != enum.PhotoModerationStatusPending {
		return err
	}
	status := enum.PhotoModerationStatusRejected
	if approved {
		status = enum.PhotoModerationStatusApproved
	}
	if m.UnsentAt != nil {
		// CHA-91: unsent while pending; the file stays for evidence (CHA-93), nothing is delivered.
		return u.store.SetPhotoStatus(ctx, messageID, status, nil)
	}
	if !approved {
		if err := u.store.SetPhotoStatus(ctx, messageID, status, ptr(u.d.Clock.Now())); err != nil {
			return err
		}
		if m.PhotoFileID != nil {
			return u.d.Files.Release(ctx, *m.PhotoFileID)
		}
		return nil
	}
	return u.store.InTx(ctx, func(ctx context.Context) error {
		updated, err := u.store.ApprovePhoto(ctx, messageID)
		if err != nil {
			return err
		}
		row, err := u.store.Conversation(ctx, m.ConversationID)
		if err != nil || row == nil || row.Conversation.ClosedAt != nil {
			return err
		}
		me, other, paired := pair(row.Members, m.SenderID)
		if !paired {
			return nil
		}
		c := row.Conversation
		// Not the first message of the conversation for analytics: a photo approved late is not.
		return delivered(ctx, u.reader, updated, Access{ConversationID: c.ID, MatchID: c.MatchID, Me: me, Other: other, LastMessageID: ptr(updated.ID)})
	})
}
