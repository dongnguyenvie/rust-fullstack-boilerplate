// Package model holds the matches module's entity, errors, events, jobs and constants.
package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the matches module (packages/core MatchErrorCode).
var (
	ErrNotFound            = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrEntitlementRequired = apperror.New(http.StatusForbidden, apperror.CodeEntitlementRequired, "")
	ErrExtendNotAllowed    = apperror.New(http.StatusConflict, apperror.CodeExtendNotAllowed, "")
)
