// Package model holds the chats module's entities (conversations, conversation_members,
// messages, call_sessions), errors, events, jobs and constants.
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
	return apperror.New(http.StatusTooManyRequests, apperror.CodeRateLimited, "").WithExtra("retryAfterSeconds", secs)
}
