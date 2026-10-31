// Package model holds the chats module's entities (conversations, conversation_members,
// messages), errors, events, jobs and constants.
package model

import (
	"net/http"
	"time"

	"api/common/apperror"
)

// Errors of the module (ChatErrorCode in packages/core).
var (
	ErrNotFound         = apperror.NotFound("conversation not found")
	ErrMessageEmpty     = apperror.BadRequest(apperror.CodeMessageEmpty, "")
	ErrMessageTooLong   = apperror.BadRequest(apperror.CodeMessageTooLong, "")
	ErrPhotoUnsupported = apperror.BadRequest(apperror.CodePhotoUnsupported, "")
	ErrUnsendExpired    = apperror.BadRequest(apperror.CodeUnsendExpired, "")
	// ErrInvalidTarget is CHA-124: a conversation with oneself.
	ErrInvalidTarget = apperror.BadRequest(apperror.CodeInvalidTarget, "")
	// ErrNotAllowed is CHA-123, CHA-125: the ConversationGate refuses the pair.
	// TODO(BP-1.13): CodeChatNotAllowed in common/apperror/codes.go and ChatErrorCode.
	ErrNotAllowed = apperror.Forbidden("CHAT_NOT_ALLOWED", "")
)

// RateLimited is RATE_LIMITED with the seconds until the window resets (retryAfterSeconds).
func RateLimited(retryAfter time.Duration) *apperror.Error {
	secs := max(int(retryAfter.Round(time.Second)/time.Second), 1)
	return apperror.New(http.StatusTooManyRequests, apperror.CodeRateLimited, "").WithExtra("retryAfterSeconds", secs)
}
