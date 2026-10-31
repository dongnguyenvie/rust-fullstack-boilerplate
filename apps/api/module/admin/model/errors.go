package model

import (
	"net/http"
	"time"

	"api/common/apperror"
)

// Errors of the admin module (packages/core AdminErrorCode, with the NestJS statuses).
var (
	ErrInvalidCredentials     = apperror.New(http.StatusUnauthorized, apperror.CodeInvalidCredentials, "")
	ErrInvalidTotp            = apperror.New(http.StatusUnauthorized, apperror.CodeInvalidTotp, "")
	ErrChallengeExpired       = apperror.New(http.StatusUnauthorized, apperror.CodeChallengeExpired, "")
	ErrTotpAlreadyEnrolled    = apperror.New(http.StatusConflict, apperror.CodeTotpAlreadyEnrolled, "")
	ErrWeakPassword           = apperror.New(http.StatusBadRequest, apperror.CodeWeakPassword, "")
	ErrSessionRevoked         = apperror.New(http.StatusUnauthorized, apperror.CodeSessionRevoked, "")
	ErrEmailInUse             = apperror.New(http.StatusConflict, apperror.CodeEmailInUse, "")
	ErrNotFound               = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrSelfChange             = apperror.New(http.StatusForbidden, apperror.CodeSelfChange, "")
	ErrLastAdmin              = apperror.New(http.StatusConflict, apperror.CodeLastAdmin, "")
	ErrInvalidRole            = apperror.New(http.StatusBadRequest, apperror.CodeInvalidRole, "")
	ErrPasswordChangeRequired = apperror.New(http.StatusForbidden, apperror.CodePasswordChangeRequired, "")
)

// InvalidRange is INVALID_RANGE with the longest range allowed.
func InvalidRange() *apperror.Error {
	return apperror.BadRequest(apperror.CodeInvalidRange, "range is empty, in the future or longer than 366 days")
}

// Locked is ADMIN_LOCKED until the given instant.
func Locked(until time.Time) *apperror.Error {
	return apperror.New(http.StatusForbidden, apperror.CodeAdminLocked, "").
		WithDetails(apperror.FieldError{Location: "until", Message: until.UTC().Format(time.RFC3339)})
}
