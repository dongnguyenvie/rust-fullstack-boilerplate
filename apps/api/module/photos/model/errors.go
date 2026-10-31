package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the photos module (packages/core PhotoErrorCode, with the NestJS statuses).
var (
	ErrPhotosMax       = apperror.New(http.StatusBadRequest, apperror.CodePhotosMax, "a profile holds at most 9 photos")
	ErrPhotosMin       = apperror.New(http.StatusBadRequest, apperror.CodePhotosMin, "a profile keeps at least 2 photos")
	ErrPhotoInvalid    = apperror.New(http.StatusBadRequest, apperror.CodePhotoInvalid, "JPEG, PNG, WebP or HEIC up to 10 MB, smallest side 320 px")
	ErrInvalidOrder    = apperror.New(http.StatusBadRequest, apperror.CodeInvalidOrder, "the order must list every photo once")
	ErrVideoInvalid    = apperror.New(http.StatusBadRequest, apperror.CodeVideoInvalid, "MP4, MOV or WebM up to 30 MB and 15 s")
	ErrNotFound        = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrFileUnavailable = apperror.New(http.StatusConflict, apperror.CodeFileUnavailable, "the upload is not available")
)
