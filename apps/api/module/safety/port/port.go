// Package port is what other modules may use of the safety module: the block checker (profiles,
// discovery, swipes, matches, chats, notifications), the discovery exclusions, the swipe guard,
// the flags and the rate limits (SAF-39, SAF-40). internal/app hands the Adapter to the consumers'
// interfaces.
package port

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/safety/biz"
	"api/module/safety/model"
)

// Domain events of the safety module (ENG-91).
const (
	TopicBlocked    = model.TopicBlocked
	TopicReported   = model.TopicReported
	TopicAutoHidden = model.TopicAutoHidden
	TopicFlagged    = model.TopicFlagged
)

// Blocked is the payload of TopicBlocked.
type Blocked = model.Blocked

// Reported is the payload of TopicReported.
type Reported = model.Reported

// AutoHidden is the payload of TopicAutoHidden.
type AutoHidden = model.AutoHidden

// Flagged is the payload of TopicFlagged.
type Flagged = model.Flagged

// Limits is the one config of every hard rate limit (SAF-39); chats reads Messages from it.
type Limits = model.Limits

// RateLimits returns RATE_LIMITS.
func RateLimits() Limits { return model.RateLimits }

// LikeRatioCheckEvery is the swipe checkpoint: the swipes module calls CheckLikeRatio on every
// 50th swipe it counts.
const LikeRatioCheckEvery = model.LikeRatioCheckEvery

// Flag resolutions moderation passes to ResolveFlag.
const (
	ResolutionClear   = model.ResolutionClear
	ResolutionDismiss = model.ResolutionDismiss
	ResolutionRestore = model.ResolutionRestore
	ResolutionWarn    = model.ResolutionWarn
	ResolutionSuspend = model.ResolutionSuspend
	ResolutionBan     = model.ResolutionBan
)

// Adapter answers other modules from the safety use cases.
type Adapter struct {
	reads      *biz.BlockReads
	excluded   *biz.ContactExcluded
	raise      *biz.RaiseFlag
	resolve    *biz.ResolveFlag
	swipeCheck *biz.SwipeCheck
	likeRatio  *biz.CheckLikeRatio
	rateFlags  *biz.RateFlags
	sentAnyway *biz.SentAnyway
	autoHidden *biz.AutoHiddenIDs
}

// Cases are the use cases the Adapter answers from.
type Cases struct {
	Reads      *biz.BlockReads
	Excluded   *biz.ContactExcluded
	Raise      *biz.RaiseFlag
	Resolve    *biz.ResolveFlag
	SwipeCheck *biz.SwipeCheck
	LikeRatio  *biz.CheckLikeRatio
	RateFlags  *biz.RateFlags
	SentAnyway *biz.SentAnyway
	AutoHidden *biz.AutoHiddenIDs
}

// New returns the adapter.
func New(c Cases) *Adapter {
	return &Adapter{
		reads: c.Reads, excluded: c.Excluded, raise: c.Raise, resolve: c.Resolve, swipeCheck: c.SwipeCheck,
		likeRatio: c.LikeRatio, rateFlags: c.RateFlags, sentAnyway: c.SentAnyway, autoHidden: c.AutoHidden,
	}
}

// BlockedAmong is the subset of userIDs in a block with the viewer, either way (profiles'
// BlockChecker).
func (a *Adapter) BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error) {
	return a.reads.BlockedAmong(ctx, viewerID, userIDs)
}

// IsBlockedEitherWay reports a block between a and b.
func (a *Adapter) IsBlockedEitherWay(ctx context.Context, x, y string) (bool, error) {
	return a.reads.IsBlockedEitherWay(ctx, x, y)
}

// BlockedIDs are the members in a block with userID, either way.
func (a *Adapter) BlockedIDs(ctx context.Context, userID string) ([]string, error) {
	return a.reads.BlockedIDs(ctx, userID)
}

// ContactExcluded are the members hidden from userID and hiding from them by contact blocking
// (SAF-51); discovery adds them to its exclusions with BlockedIDs.
func (a *Adapter) ContactExcluded(ctx context.Context, userID string) ([]string, error) {
	return a.excluded.Run(ctx, userID)
}

// DiscoveryExcluded are the blocked and contact-blocked members of userID (SAF-40, SAF-53); add
// AutoHiddenIDs for the auto-hidden ones.
func (a *Adapter) DiscoveryExcluded(ctx context.Context, userID string) ([]string, error) {
	blocked, err := a.reads.BlockedIDs(ctx, userID)
	if err != nil {
		return nil, err
	}
	contacts, err := a.excluded.Run(ctx, userID)
	return append(blocked, contacts...), err
}

// RaiseFlag opens a flag unless one of that type is open.
func (a *Adapter) RaiseFlag(ctx context.Context, userID string, typ enum.UserFlagType, p enum.ModerationPriority, details map[string]any) error {
	_, err := a.raise.Run(ctx, userID, typ, p, details)
	return err
}

// ResolveFlag closes the open flag of that type.
func (a *Adapter) ResolveFlag(ctx context.Context, userID string, typ enum.UserFlagType, resolution string) (bool, error) {
	return a.resolve.Run(ctx, userID, typ, resolution)
}

// SwipeCheck is the swipe guard (SAF-24, SAF-27): call it before every new swipe; ok false means
// RATE_LIMITED with resetsAt.
func (a *Adapter) SwipeCheck(ctx context.Context, userID string) (bool, time.Time, error) {
	return a.swipeCheck.Run(ctx, userID)
}

// CheckLikeRatio is SAF-26, for the swipes module's checkpoint; true when it flagged.
func (a *Adapter) CheckLikeRatio(ctx context.Context, userID string) (bool, error) {
	return a.likeRatio.Run(ctx, userID)
}

// CapReached raises RATE_LIMITED for a hard cap (SAF-38).
func (a *Adapter) CapReached(ctx context.Context, userID, capName string) {
	a.rateFlags.CapReached(ctx, userID, capName)
}

// SpamSuspected is CHA-32.
func (a *Adapter) SpamSuspected(ctx context.Context, userID, conversationID string) {
	a.rateFlags.SpamSuspected(ctx, userID, conversationID)
}

// SentAnyway is CHA-65 / CHA-66.
func (a *Adapter) SentAnyway(ctx context.Context, userID, conversationID, messageID string) {
	a.sentAnyway.Run(ctx, userID, conversationID, messageID)
}

// AutoHiddenIDs are the members with an open AUTO_HIDDEN flag, out of every deck even when
// paused (SAF-37, SAF-40).
func (a *Adapter) AutoHiddenIDs(ctx context.Context) ([]string, error) {
	return a.autoHidden.Run(ctx)
}
