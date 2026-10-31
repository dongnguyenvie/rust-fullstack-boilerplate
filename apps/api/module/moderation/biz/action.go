package biz

import (
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// Action is a moderation action as the console shows it.
type Action struct {
	ID             string
	UserID         string
	Type           enum.ModerationActionType
	Field          *enum.ClearableField
	Reason         string
	Note           string
	ExpiresAt      *time.Time
	ActorID        *string
	ReportID       *string
	AcknowledgedAt *time.Time
	CreatedAt      time.Time
}

func actionOf(a model.Action) Action {
	return Action{ID: a.ID, UserID: a.UserID, Type: a.Type, Field: a.Field, Reason: a.Reason, Note: a.Note, ExpiresAt: a.ExpiresAt,
		ActorID: a.ActorID, ReportID: a.ReportID, AcknowledgedAt: a.AcknowledgedAt, CreatedAt: a.CreatedAt}
}

func actionsOf(rows []model.Action) []Action {
	out := make([]Action, len(rows))
	for i, r := range rows {
		out[i] = actionOf(r)
	}
	return out
}

// auditActions are the audit actions of the action types.
var auditActions = map[enum.ModerationActionType]string{
	enum.ModerationActionTypeWarn:         "user.warn",
	enum.ModerationActionTypeSuspend:      "user.suspend",
	enum.ModerationActionTypeBan:          "user.ban",
	enum.ModerationActionTypeRestore:      "user.restore",
	enum.ModerationActionTypeClearContent: "user.clear_content",
}
