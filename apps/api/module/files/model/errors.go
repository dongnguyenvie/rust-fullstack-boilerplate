package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the module.
var (
	ErrFileInvalid     = apperror.New(http.StatusBadRequest, apperror.CodeFileInvalid, "")
	ErrFileMismatch    = apperror.New(http.StatusBadRequest, apperror.CodeFileMismatch, "")
	ErrFileUnavailable = apperror.New(http.StatusConflict, apperror.CodeFileUnavailable, "")
	ErrFileAttached    = apperror.New(http.StatusConflict, apperror.CodeFileAttached, "")
	ErrFileNotFound    = apperror.NotFound("file not found")
)
