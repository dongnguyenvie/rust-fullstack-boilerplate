package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the photos module (packages/core PhotoErrorCode).
var (
	ErrPhotosMax       = apperror.New(http.StatusBadRequest, apperror.CodePhotosMax, "a gallery holds at most 9 photos")
	ErrPhotoInvalid    = apperror.New(http.StatusBadRequest, apperror.CodePhotoInvalid, "JPEG, PNG, WebP or HEIC up to 10 MB, smallest side 320 px")
	ErrInvalidOrder    = apperror.New(http.StatusBadRequest, apperror.CodeInvalidOrder, "the order must list every photo once")
	ErrNotFound        = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrFileUnavailable = apperror.New(http.StatusConflict, apperror.CodeFileUnavailable, "the upload is not available")
)
