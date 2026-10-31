package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the module.
var (
	ErrEmailRequired     = apperror.New(http.StatusBadRequest, apperror.CodeEmailRequired, "")
	ErrNotFound          = apperror.NotFound("support request not found")
	ErrAlreadyClosed     = apperror.New(http.StatusBadRequest, apperror.CodeAlreadyClosed, "")
	ErrNoteRequired      = apperror.New(http.StatusBadRequest, apperror.CodeNoteRequired, "")
	ErrNoRecipient       = apperror.New(http.StatusBadRequest, apperror.CodeNoRecipient, "")
	ErrInvalidAttachment = apperror.New(http.StatusBadRequest, apperror.CodeInvalidAttachment, "")
)
