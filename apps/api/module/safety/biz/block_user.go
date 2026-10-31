package biz

import (
	"context"

	"api/common/ids"
	"api/internal/enum"
	"api/module/safety/model"
)

// Members is what safety asks of the users module.
type Members interface {
	// Exists reports a member account that is not purged.
	Exists(ctx context.Context, userID string) (bool, error)
	// Status is the member status; ok false when there is no such member.
	Status(ctx context.Context, userID string) (status enum.MemberStatus, ok bool, err error)
	// TransitionStatus moves the status from one value to another; false when it was not `from`.
	TransitionStatus(ctx context.Context, userID string, from, to enum.MemberStatus) (bool, error)
}

// BlockUserStore is what blocking needs from storage.
type BlockUserStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// CreateBlock inserts the pair; false when it already existed.
	CreateBlock(ctx context.Context, b *model.Block) (bool, error)
}

// BlockUser is SAF-1..7: idempotent; chats reads the block through the conversation gate (CHA-123).
type BlockUser struct {
	store BlockUserStore
	d     Deps
}

// NewBlockUser returns the use case.
func NewBlockUser(store BlockUserStore, d Deps) *BlockUser { return &BlockUser{store: store, d: d} }

// Run blocks blockedID for blockerID.
func (u *BlockUser) Run(ctx context.Context, blockerID, blockedID string) error {
	if !ids.Valid(blockedID) {
		return model.ErrNotFound
	}
	if err := assertTarget(ctx, u.d, blockerID, blockedID); err != nil {
		return err
	}
	return u.store.InTx(ctx, func(ctx context.Context) error {
		created, err := u.store.CreateBlock(ctx, &model.Block{ID: ids.New(), BlockerID: blockerID, BlockedID: blockedID, CreatedAt: u.d.Clock.Now()})
		if err != nil {
			return err
		}
		return publishBlocked(ctx, u.d, blockerID, blockedID, created)
	})
}

// assertTarget: not yourself, and a member account that still exists (SAF-7).
func assertTarget(ctx context.Context, d Deps, actorID, targetID string) error {
	if actorID == targetID {
		return model.ErrInvalidTarget
	}
	ok, err := d.Members.Exists(ctx, targetID)
	if err != nil {
		return err
	}
	if !ok {
		return model.ErrNotFound
	}
	return nil
}

// publishBlocked tells listeners about a new block row, in the transaction that made it.
func publishBlocked(ctx context.Context, d Deps, blockerID, blockedID string, created bool) error {
	if !created {
		return nil
	}
	return d.Events.Publish(ctx, model.TopicBlocked, model.Blocked{BlockerID: blockerID, BlockedID: blockedID})
}
