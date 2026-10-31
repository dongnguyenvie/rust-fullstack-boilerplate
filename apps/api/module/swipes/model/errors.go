// Package model holds the swipes module's entities, errors, events, jobs and constants.
package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the swipes module (packages/core SwipeErrorCode).
var (
	ErrOnboardingRequired    = apperror.New(http.StatusForbidden, apperror.CodeOnboardingRequired, "")
	ErrLocationRequired      = apperror.New(http.StatusBadRequest, apperror.CodeLocationRequired, "")
	ErrProfilePaused         = apperror.New(http.StatusForbidden, apperror.CodeProfilePaused, "")
	ErrNotFound              = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrAlreadySwiped         = apperror.New(http.StatusConflict, apperror.CodeAlreadySwiped, "")
	ErrLikeLimitReached      = apperror.New(http.StatusTooManyRequests, apperror.CodeLikeLimitReached, "")
	ErrSuperLikeLimitReached = apperror.New(http.StatusTooManyRequests, apperror.CodeSuperLikeLimitReached, "")
	ErrRateLimited           = apperror.New(http.StatusTooManyRequests, apperror.CodeRateLimited, "")
	ErrEntitlementRequired   = apperror.New(http.StatusForbidden, apperror.CodeEntitlementRequired, "")
	ErrRewindNotAllowed      = apperror.New(http.StatusConflict, apperror.CodeRewindNotAllowed, "")
)
