package model

import (
	"time"

	"api/internal/enum"
)

// Message is one chat message (table messages). Ids are UUID v7, so they sort by time.
type Message struct {
	ID              string `gorm:"primaryKey"`
	ConversationID  string
	SenderID        string
	Kind            enum.MessageKind
	Text            *string
	PhotoFileID     *string
	PhotoKey        *string
	PhotoBucket     *string
	PhotoStatus     *enum.PhotoModerationStatus
	GifProvider     *string
	GifID           *string
	GifURL          *string `gorm:"column:gif_url"`
	GifStillURL     *string `gorm:"column:gif_still_url"`
	GifWidth        *int
	GifHeight       *int
	VoiceFileID     *string
	VoiceKey        *string
	VoiceBucket     *string
	VoiceDurationMs *int
	VoiceWaveform   Ints
	CallID          *string
	CallStatus      *enum.CallStatus
	CallDurationS   *int `gorm:"column:call_duration_s"`
	ClientMessageID string
	CreatedAt       time.Time
	DeletedAt       *time.Time
	UnsentAt        *time.Time
	ScrubbedAt      *time.Time
}

// TableName is the table of the entity.
func (Message) TableName() string { return "messages" }
