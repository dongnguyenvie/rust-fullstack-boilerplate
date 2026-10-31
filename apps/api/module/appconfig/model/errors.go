package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the module.
var (
	ErrInvalidVersion = apperror.New(http.StatusBadRequest, apperror.CodeInvalidVersion, "")
	ErrVersionExists  = apperror.New(http.StatusBadRequest, apperror.CodeVersionExists, "")
	ErrMaintenance    = apperror.New(http.StatusServiceUnavailable, apperror.CodeMaintenance, "")
	ErrUpgradeNeeded  = apperror.New(426, apperror.CodeUpgradeRequired, "")
)
