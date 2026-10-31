package biz

import (
	"context"
	"time"

	"api/common/ids"
	"api/module/safety/model"
)

// assertTarget: not yourself, and a member account that still exists (SAF-7).
func (s *Service) assertTarget(ctx context.Context, actorID, targetID string) error {
	if actorID == targetID {
		return model.ErrInvalidTarget
	}
	ok, err := s.Members.Exists(ctx, targetID)
	if err != nil {
		return err
	}
	if !ok {
		return model.ErrNotFound
	}
	return nil
}

// BlockUser is SAF-1..7: idempotent; the pair's match ends with the generic removal (SAF-5).
func (s *Service) BlockUser(ctx context.Context, blockerID, blockedID string) error {
	if !ids.Valid(blockedID) {
		return model.ErrNotFound
	}
	if err := s.assertTarget(ctx, blockerID, blockedID); err != nil {
		return err
	}
	return s.Store.InTx(ctx, func(ctx context.Context) error {
		created, err := s.Store.CreateBlock(ctx, &model.Block{ID: ids.New(), BlockerID: blockerID, BlockedID: blockedID, CreatedAt: s.Clock.Now()})
		if err != nil {
			return err
		}
		if err := s.afterBlock(ctx, blockerID, blockedID); err != nil {
			return err
		}
		return s.publishBlocked(ctx, blockerID, blockedID, created)
	})
}

// afterBlock ends the match (SAF-5).
func (s *Service) afterBlock(ctx context.Context, blockerID, blockedID string) error {
	return s.Matches.EndBetween(ctx, blockerID, blockedID, model.MatchEndedBlock, blockerID)
}

// publishBlocked tells listeners about a new block row, in the transaction that made it.
func (s *Service) publishBlocked(ctx context.Context, blockerID, blockedID string, created bool) error {
	if !created {
		return nil
	}
	return s.Events.Publish(ctx, model.TopicBlocked, model.Blocked{BlockerID: blockerID, BlockedID: blockedID})
}

// BlockedAmong is the subset of userIDs in a block with the viewer, either way.
func (s *Service) BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := s.Store.BlockedAmong(ctx, viewerID, userIDs)
	for _, id := range rows {
		out[id] = true
	}
	return out, err
}

// BlockedIDs are the members in a block with userID, either way.
func (s *Service) BlockedIDs(ctx context.Context, userID string) ([]string, error) {
	return s.Store.BlockedIDs(ctx, userID)
}

// IsBlockedEitherWay reports a block between a and b.
func (s *Service) IsBlockedEitherWay(ctx context.Context, a, b string) (bool, error) {
	return s.Store.IsBlockedEitherWay(ctx, a, b)
}

// PurgeMember is P2.7 / ACC-61 / SAF-52: blocks, contact blocks, the contact index and the
// "Send anyway" rows go with the account. Reports and evidence stay for moderation.
func (s *Service) PurgeMember(ctx context.Context, userID string) error {
	for _, f := range []func(context.Context, string) error{
		s.Store.DeleteBlocksOf, s.Store.DeleteContactBlocks, s.Store.DeleteContactIndex, s.Store.DeleteConfirmationsOf,
	} {
		if err := f(ctx, userID); err != nil {
			return err
		}
	}
	return nil
}

func (s *Service) now() time.Time { return s.Clock.Now() }

// AutoHiddenIDs are the members with an open AUTO_HIDDEN flag.
func (s *Service) AutoHiddenIDs(ctx context.Context) ([]string, error) {
	return s.Store.AutoHiddenIDs(ctx)
}
