package model

import "api/internal/enum"

// Domain events of the safety module (ENG-91), published after commit with camelCase payloads.
const (
	TopicBlocked    = "safety.blocked"
	TopicReported   = "safety.reported"
	TopicAutoHidden = "safety.autoHidden"
	TopicFlagged    = "safety.flagged"
)

// TopicUserPurged is the topic of the users module safety listens to.
// TODO(HF-2.3): read it from module/users/port once it re-exports its events.
const TopicUserPurged = "users.purged"

// UserLifecycle is the payload of the users lifecycle events.
type UserLifecycle struct {
	UserID string `json:"userId"`
}

// Blocked is the payload of TopicBlocked (a new block row).
type Blocked struct {
	BlockerID string `json:"blockerId"`
	BlockedID string `json:"blockedId"`
}

// Reported is the payload of TopicReported; moderation re-screens photos for INAPPROPRIATE_PHOTOS (MOD-10).
type Reported struct {
	ReportID   string                  `json:"reportId"`
	ReporterID string                  `json:"reporterId"`
	ReportedID string                  `json:"reportedId"`
	Reasons    []enum.ReportReason     `json:"reasons"`
	Context    enum.ReportContext      `json:"context"`
	Priority   enum.ModerationPriority `json:"priority"`
}

// AutoHidden is the payload of TopicAutoHidden.
type AutoHidden struct {
	UserID string `json:"userId"`
	Reason string `json:"reason"`
}

// Flagged is the payload of TopicFlagged.
type Flagged struct {
	FlagID string            `json:"flagId"`
	UserID string            `json:"userId"`
	Type   enum.UserFlagType `json:"type"`
}
