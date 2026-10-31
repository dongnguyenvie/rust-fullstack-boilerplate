// Package model holds the auth entities (the tables auth owns: identities, sessions, consents),
// its errors, events and constants.
package model

import (
	"net/http"

	"api/common/apperror"
)

// Refusals of member sign-in and sessions (packages/core AuthErrorCode). Extra
// members (apperror.WithExtra) are added where they are raised.
var (
	ErrInvalidEmail           = apperror.New(http.StatusBadRequest, apperror.CodeInvalidEmail, "invalid email")
	ErrInvalidPhone           = apperror.New(http.StatusBadRequest, apperror.CodeInvalidPhone, "invalid phone number")
	ErrPhoneCountryNotAllowed = apperror.New(http.StatusBadRequest, apperror.CodePhoneCountryNotAllowed, "phone country not allowed")
	ErrOtpExpired             = apperror.New(http.StatusBadRequest, apperror.CodeOtpExpired, "code expired")
	ErrOtpInvalid             = apperror.New(http.StatusBadRequest, apperror.CodeOtpInvalid, "wrong code")
	ErrOtpLocked              = apperror.New(http.StatusBadRequest, apperror.CodeOtpLocked, "too many wrong codes")
	ErrOtpCooldown            = apperror.New(http.StatusTooManyRequests, apperror.CodeOtpCooldown, "wait before asking for a new code")
	ErrRateLimited            = apperror.New(http.StatusTooManyRequests, apperror.CodeRateLimited, "too many requests")
	ErrInvalidIDToken         = apperror.New(http.StatusUnauthorized, apperror.CodeInvalidIDToken, "invalid identity token")
	ErrIdentityInUse          = apperror.New(http.StatusConflict, apperror.CodeIdentityInUse, "identity in use")
	ErrConsentRequired        = apperror.New(http.StatusForbidden, apperror.CodeConsentRequired, "consent required")
	ErrConsentOutdated        = apperror.New(http.StatusForbidden, apperror.CodeConsentOutdated, "consent outdated")
	ErrSessionRevoked         = apperror.New(http.StatusUnauthorized, apperror.CodeSessionRevoked, "session revoked")
	ErrAccountSuspended       = apperror.New(http.StatusForbidden, apperror.CodeAccountSuspended, "account suspended")
	ErrAccountBanned          = apperror.New(http.StatusForbidden, apperror.CodeAccountBanned, "account banned")
	ErrAccountPendingDeletion = apperror.New(http.StatusForbidden, apperror.CodeAccountPendingDeletion, "account pending deletion")
)
