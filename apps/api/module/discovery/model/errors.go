// Package model holds the discovery module's entities (Boost, TopPick), errors, events, jobs and
// constants.
package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the discovery module (packages/core DiscoveryErrorCode).
var (
	ErrLocationRequired   = apperror.New(http.StatusBadRequest, apperror.CodeLocationRequired, "")
	ErrOnboardingRequired = apperror.New(http.StatusForbidden, apperror.CodeOnboardingRequired, "")
	ErrProfilePaused      = apperror.New(http.StatusForbidden, apperror.CodeProfilePaused, "")
	ErrBoostActive        = apperror.New(http.StatusConflict, apperror.CodeBoostActive, "")
	ErrNoBoostsLeft       = apperror.New(http.StatusForbidden, apperror.CodeNoBoostsLeft, "")
	ErrThemeNotFound      = apperror.New(http.StatusNotFound, apperror.CodeThemeNotFound, "")
)
