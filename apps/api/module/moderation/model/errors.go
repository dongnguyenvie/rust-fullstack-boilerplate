// Package model holds the moderation tables, constants, errors, events and jobs (moderation.md):
// one file per table; the screening and verification sub-folders map photo_reviews and
// verification_requests from here.
package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the module (packages/core ModerationErrorCode).
var (
	ErrNotFound        = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrNoteRequired    = apperror.New(http.StatusBadRequest, apperror.CodeNoteRequired, "a note of at least 10 characters is required")
	ErrInvalidDuration = apperror.New(http.StatusBadRequest, apperror.CodeInvalidDuration, "a suspension lasts 1 to 90 days")
	ErrActionRequired  = apperror.New(http.StatusBadRequest, apperror.CodeActionRequired, "an action is required")
	ErrAlreadyResolved = apperror.New(http.StatusConflict, apperror.CodeAlreadyResolved, "")
	ErrInvalidTarget   = apperror.New(http.StatusBadRequest, apperror.CodeInvalidTarget, "")
	ErrReasonRequired  = apperror.New(http.StatusBadRequest, apperror.CodeReasonRequired, "a reason is required")
	ErrFieldRequired   = apperror.New(http.StatusBadRequest, apperror.CodeFieldRequired, "the field to clear is required")
	ErrNotEligible     = apperror.New(http.StatusBadRequest, apperror.CodeNotEligible, "")
	ErrAlreadyVerified = apperror.New(http.StatusConflict, apperror.CodeAlreadyVerified, "")
	ErrAlreadyPending  = apperror.New(http.StatusConflict, apperror.CodeAlreadyPending, "")
	ErrNoApprovedPhoto = apperror.New(http.StatusBadRequest, apperror.CodeNoApprovedPhoto, "")
	ErrTooManyAttempts = apperror.New(http.StatusBadRequest, apperror.CodeTooManyAttempts, "")
	ErrUploadMissing   = apperror.New(http.StatusBadRequest, apperror.CodeUploadMissing, "")
	ErrAppealToken     = apperror.New(http.StatusBadRequest, apperror.CodeAppealTokenInvalid, "")
	ErrAlreadyAppealed = apperror.New(http.StatusConflict, apperror.CodeAlreadyAppealed, "")
	ErrMessageLength   = apperror.New(http.StatusBadRequest, apperror.CodeMessageLength, "the message must be 20 to 2000 characters")
)

// ErrClaimed is CLAIMED: another moderator holds the item.
func ErrClaimed(holder string) *apperror.Error {
	return apperror.New(http.StatusConflict, apperror.CodeClaimed, "being reviewed by "+holder)
}
