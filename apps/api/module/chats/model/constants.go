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
	VoiceMaxBytes = 2 * 1024 * 1024
	// VoiceMinMs and VoiceMaxMs are CHA-80: the apps' 1–60 s with a server tolerance.
	VoiceMinMs           = 1000 - 500
	VoiceMaxMs           = 60_000 + 1000
	VoiceWaveformSamples = 48

	ConversationsPageSize = 30
	MessagesPageSize      = 50
	PageSizeMax           = 100

	// TypingTTL is CHA-19: typing expires without a refresh.
	TypingTTL = 5 * time.Second
	// ViewingTTL is NTF-2: the client refreshes the viewing marker every half TTL.
	ViewingTTL = 60 * time.Second
	// MediaURLTTL is the lifetime of a signed photo or voice URL.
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

	// Icebreakers is CHA-50; IcebreakersInterestMax is CHA-51.
	Icebreakers            = 3
	IcebreakersInterestMax = 2

	// GIFs (CHA-72).
	GifsPageSize    = 24
	GifsPageSizeMax = 50
	GifQueryMax     = 50
	GifCacheTTL     = 10 * time.Minute
	GifOffsetMax    = 4999
	// GifRating is CHA-71: the only rating let through.
	GifRating = "pg-13"

	// Rate limits (CHA-30..32, CHA-72, CHA-84).
	MessagesPerMinute             = 30
	MessagesPerConversationMinute = 20
	MessagesPerDay                = 1000
	PhotosPerHour                 = 10
	VoicePerHour                  = 10
	GifSearchesPerMinute          = 60
	SpamConversations             = 5
	SpamWindow                    = 10 * time.Minute
)

// Calls (CHA-105..113).
const (
	CallRing        = 30 * time.Second
	CallKeepAlive   = 20 * time.Second
	CallStale       = 60 * time.Second
	CallMaxDuration = 2 * time.Hour
	CallTokenTTL    = 2 * time.Minute
	// CallStartsPerHour and CallStartsPerConversationHour are CHA-109.
	CallStartsPerHour             = 10
	CallStartsPerConversationHour = 5
)

// PhotoTypes are CHA-7: JPEG, PNG, HEIC.
var PhotoTypes = []string{"image/jpeg", "image/png", "image/heic"}

// VoiceTypes are CHA-81: AAC (MP4 container) from mobile and Safari, Opus WebM from other browsers.
var VoiceTypes = []string{"audio/mp4", "audio/aac", "audio/webm"}

// Extensions name the uploaded file by content type.
var Extensions = map[string]string{
	"image/jpeg": "jpg", "image/png": "png", "image/heic": "heic",
	"audio/mp4": "m4a", "audio/aac": "aac", "audio/webm": "webm",
}

// OpenStatuses are CHA-28: hidden and paused members keep their chats; suspended ones are out of
// sight until restored (MAT-23).
var OpenStatuses = []enum.MemberStatus{enum.MemberStatusActive, enum.MemberStatusPaused, enum.MemberStatusHidden}

// ActiveCallStatuses are the statuses of a call that is not final.
var ActiveCallStatuses = []enum.CallStatus{enum.CallStatusRinging, enum.CallStatusOngoing}
