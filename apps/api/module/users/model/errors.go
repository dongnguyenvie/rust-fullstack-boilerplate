package model

import (
	"net/http"

	"api/common/apperror"
)

// Refusals of the users module, (packages/core UserErrorCode).
var (
	ErrInvalidFirstName     = apperror.New(http.StatusBadRequest, apperror.CodeInvalidFirstName, "invalid first name")
	ErrOnboardingIncomplete = apperror.New(http.StatusBadRequest, apperror.CodeOnboardingIncomplete, "onboarding incomplete")
	ErrIdentityInUse        = apperror.New(http.StatusConflict, apperror.CodeIdentityInUse, "identity in use")
	ErrLastIdentity         = apperror.New(http.StatusConflict, apperror.CodeLastIdentity, "last sign-in method")
	ErrAccountBanned        = apperror.New(http.StatusForbidden, apperror.CodeAccountBanned, "account banned")
	ErrAccountSuspended     = apperror.New(http.StatusForbidden, apperror.CodeAccountSuspended, "account suspended")
	ErrInvalidEmail         = apperror.New(http.StatusBadRequest, apperror.CodeInvalidEmail, "invalid email")
	ErrOtpExpired           = apperror.New(http.StatusBadRequest, apperror.CodeOtpExpired, "code expired")
	ErrRestoreUnavailable   = apperror.New(http.StatusBadRequest, apperror.CodeRestoreUnavailable, "restore unavailable")
	ErrNotFound             = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "not found")
	ErrExportRateLimited    = apperror.New(http.StatusBadRequest, apperror.CodeExportRateLimited, "one export per 24 hours")
	ErrExportNotReady       = apperror.New(http.StatusBadRequest, apperror.CodeExportNotReady, "export not ready")
	ErrExportExpired        = apperror.New(http.StatusBadRequest, apperror.CodeExportExpired, "export expired")
	ErrOnboardingRequired   = apperror.New(http.StatusForbidden, apperror.CodeOnboardingRequired, "onboarding required")
	ErrRateLimited          = apperror.New(http.StatusTooManyRequests, apperror.CodeRateLimited, "too many requests")
	ErrTextContactInfo      = apperror.New(http.StatusBadRequest, apperror.CodeTextContactInfo, "text carries contact info")
	ErrPermissionRequired   = apperror.New(http.StatusForbidden, apperror.CodePermissionRequired, "permission required")
	ErrAdminUserNotFound    = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "member not found")
)
