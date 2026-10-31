package model

import (
	"time"

	"api/internal/enum"
)

// CallSession is one video call (table call_sessions).
type CallSession struct {
	ID             string `gorm:"primaryKey"`
	ConversationID string
	CallerID       string
	CalleeID       string
	Status         enum.CallStatus
	EndReason      *enum.CallEndReason
	Provider       string
	Room           string
	CreatedAt      time.Time
	AnsweredAt     *time.Time
	EndedAt        *time.Time
	LastAliveAt    *time.Time
	UpdatedAt      time.Time
}

// TableName is the table of the entity.
func (CallSession) TableName() string { return "call_sessions" }

// Other is the member of the call that is not userID.
func (c CallSession) Other(userID string) string {
	if c.CallerID == userID {
		return c.CalleeID
	}
	return c.CallerID
}

// RoomName is `call_<callId>` (CHA-105).
func RoomName(callID string) string { return "call_" + callID }
