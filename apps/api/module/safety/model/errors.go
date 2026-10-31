// Package model holds the safety module's entities, errors, events, jobs and constants.
package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the safety module (packages/core SafetyErrorCode).
var (
	ErrInvalidTarget   = apperror.New(http.StatusBadRequest, apperror.CodeInvalidTarget, "you cannot do that to yourself")
	ErrDetailsRequired = apperror.New(http.StatusBadRequest, apperror.CodeDetailsRequired, "a note is required for this reason")
	ErrNotFound        = apperror.NotFound("")
)
