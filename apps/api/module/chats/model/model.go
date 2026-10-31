// Package model holds the entities, limits, events and errors of the chats module.
package model

import (
	"database/sql/driver"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"api/common/apperror"
	"api/internal/enum"
)

// Limits (chat.md). The CHA-30..32 message limits are safety's RATE_LIMITS.messages in NestJS;
// MESSAGE_LIMITS mirrors packages/core.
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

// Conversation is the one conversation of a match (table conversations).
type Conversation struct {
	ID            string `gorm:"primaryKey"`
	MatchID       string
	LastMessageAt *time.Time
	LastMessageID *string
	CreatedAt     time.Time
	ClosedAt      *time.Time
	UpdatedAt     time.Time
}

// TableName is the table of the entity.
func (Conversation) TableName() string { return "conversations" }

// Member is one of the two members of a conversation (table conversation_members).
type Member struct {
	ConversationID    string `gorm:"primaryKey"`
	UserID            string `gorm:"primaryKey"`
	LastReadMessageID *string
	LastReadAt        *time.Time
	VideoCallsEnabled bool
	CreatedAt         time.Time
}

// TableName is the table of the entity.
func (Member) TableName() string { return "conversation_members" }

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

// Ints is a Postgres INTEGER[] column.
type Ints []int

// Value implements driver.Valuer.
func (a Ints) Value() (driver.Value, error) {
	parts := make([]string, len(a))
	for i, v := range a {
		parts[i] = strconv.Itoa(v)
	}
	return "{" + strings.Join(parts, ",") + "}", nil
}

// Scan implements sql.Scanner.
func (a *Ints) Scan(src any) error {
	var s string
	switch v := src.(type) {
	case nil:
		*a = Ints{}
		return nil
	case string:
		s = v
	case []byte:
		s = string(v)
	default:
		return fmt.Errorf("ints: cannot scan %T", src)
	}
	s = strings.Trim(s, "{}")
	out := Ints{}
	if s != "" {
		for _, p := range strings.Split(s, ",") {
			n, err := strconv.Atoi(strings.TrimSpace(p))
			if err != nil {
				return fmt.Errorf("ints: %w", err)
			}
			out = append(out, n)
		}
	}
	*a = out
	return nil
}

// Errors of the module (ChatErrorCode in packages/core).
var (
	ErrNotFound         = apperror.NotFound("conversation not found")
	ErrMessageEmpty     = apperror.BadRequest(apperror.CodeMessageEmpty, "")
	ErrMessageTooLong   = apperror.BadRequest(apperror.CodeMessageTooLong, "")
	ErrPhotoUnsupported = apperror.BadRequest(apperror.CodePhotoUnsupported, "")
	ErrConfirmRequired  = apperror.BadRequest(apperror.CodeConfirmRequired, "")
	ErrGifUnavailable   = apperror.BadRequest(apperror.CodeGifUnavailable, "")
	ErrVoiceInvalid     = apperror.BadRequest(apperror.CodeVoiceInvalid, "")
	ErrUnsendExpired    = apperror.BadRequest(apperror.CodeUnsendExpired, "")
	ErrCallsLocked      = apperror.BadRequest(apperror.CodeCallsLocked, "")
	ErrCallBusy         = apperror.BadRequest(apperror.CodeCallBusy, "")
)

// RateLimited is RATE_LIMITED with the seconds until the window resets (retryAfterSeconds).
func RateLimited(retryAfter time.Duration) *apperror.Error {
	secs := max(int(retryAfter.Round(time.Second)/time.Second), 1)
	return apperror.New(http.StatusTooManyRequests, apperror.CodeRateLimited, "").
		WithDetails(apperror.FieldError{Location: "retryAfterSeconds", Value: secs})
}
