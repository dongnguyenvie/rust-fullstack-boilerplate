// Package port is what other modules may use of the safety module: the block checks (chats,
// users, photos, notifications), the flags and the auto-hidden members (SAF-37, SAF-40).
// internal/app hands the Adapter to the consumers' interfaces.
package port

import (
	"context"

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

// Limits is the one config of every hard rate limit (SAF-39).
type Limits = model.Limits

// RateLimits returns RATE_LIMITS.
func RateLimits() Limits { return model.RateLimits }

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
	raise      *biz.RaiseFlag
	resolve    *biz.ResolveFlag
	autoHidden *biz.AutoHiddenIDs
}

// Cases are the use cases the Adapter answers from.
type Cases struct {
	Reads      *biz.BlockReads
	Raise      *biz.RaiseFlag
	Resolve    *biz.ResolveFlag
	AutoHidden *biz.AutoHiddenIDs
}

// New returns the adapter.
func New(c Cases) *Adapter {
	return &Adapter{reads: c.Reads, raise: c.Raise, resolve: c.Resolve, autoHidden: c.AutoHidden}
}

// BlockedAmong is the subset of userIDs in a block with the viewer, either way (the member
// directory, the chat list, the push gate).
func (a *Adapter) BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error) {
	return a.reads.BlockedAmong(ctx, viewerID, userIDs)
}

// IsBlocked reports a block between x and y, either way (the conversation gate, the gallery).
func (a *Adapter) IsBlocked(ctx context.Context, x, y string) (bool, error) {
	return a.reads.IsBlocked(ctx, x, y)
}

// BlockedIDs are the members in a block with userID, either way.
func (a *Adapter) BlockedIDs(ctx context.Context, userID string) ([]string, error) {
	return a.reads.BlockedIDs(ctx, userID)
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

// AutoHiddenIDs are the members with an open AUTO_HIDDEN flag, out of the member directory even
// when paused (SAF-37, SAF-40).
func (a *Adapter) AutoHiddenIDs(ctx context.Context) ([]string, error) {
	return a.autoHidden.Run(ctx)
}
