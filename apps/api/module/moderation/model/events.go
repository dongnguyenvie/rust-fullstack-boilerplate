package model

import (
	"time"

	"api/internal/enum"
)

// Topics the module publishes (ENG-91); those it consumes are the publishers' port constants.
const (
	TopicActionTaken = "moderation.actionTaken"
)

// ActionTaken is the payload of TopicActionTaken.
type ActionTaken struct {
	ActionID  string                    `json:"actionId"`
	UserID    string                    `json:"userId"`
	Type      enum.ModerationActionType `json:"type"`
	Reason    string                    `json:"reason"`
	ExpiresAt *time.Time                `json:"expiresAt"`
}
