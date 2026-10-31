package model

import (
	"time"

	"api/internal/enum"
)

// Limits (chat.md). MESSAGE_LIMITS (CHA-30..32) mirrors packages/core.
const (
	// TextMax is CHA-6, characters after trimming.
	TextMax       = 1000
	PhotoMaxBytes = 10 * 1024 * 1024

	ConversationsPageSize = 30
	MessagesPageSize      = 50
	PageSizeMax           = 100

	// TypingTTL is CHA-19: typing expires without a refresh.
	TypingTTL = 5 * time.Second
	// ViewingTTL is NTF-2: the client refreshes the viewing marker every half TTL.
	ViewingTTL = 60 * time.Second
	// MediaURLTTL is the lifetime of a signed photo URL.
	MediaURLTTL = 5 * time.Minute
	// Retention is CHA-27: closed conversations are kept this long, then purged.
	Retention = 180 * 24 * time.Hour
	// UnsentRetention is CHA-93: unsent content kept for evidence this long, then scrubbed.
	UnsentRetention = 180 * 24 * time.Hour
	// RetentionBatch is the rows one retention run handles per step.
	RetentionBatch = 500
	// UnsendWindow is CHA-90.
	UnsendWindow = 15 * time.Minute
	// PushPreviewMax is the length of the text carried by chats.messageSent.
	PushPreviewMax = 80

	// Rate limits (CHA-30, CHA-31).
	MessagesPerMinute             = 30
	MessagesPerConversationMinute = 20
	MessagesPerDay                = 1000
	PhotosPerHour                 = 10
	// ConversationsPerHour is CHA-126: createConversation calls per member, an existing
	// conversation returned included.
	ConversationsPerHour = 30
)

// PhotoTypes are CHA-7: JPEG, PNG, HEIC.
var PhotoTypes = []string{"image/jpeg", "image/png", "image/heic"}

// Extensions name the uploaded file by content type.
var Extensions = map[string]string{
	"image/jpeg": "jpg", "image/png": "png", "image/heic": "heic",
}

// OpenStatuses are CHA-28: hidden and paused members keep their chats; suspended ones are out of
// sight until restored (CHA-25).
var OpenStatuses = []enum.MemberStatus{enum.MemberStatusActive, enum.MemberStatusPaused, enum.MemberStatusHidden}
