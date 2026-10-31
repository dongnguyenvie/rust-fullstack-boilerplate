package model

import "time"

// PHO-1, PHO-2: packages/core PHOTO_LIMITS.
const (
	PhotosMax       = 9
	PhotoMaxBytes   = 10 * 1024 * 1024
	PhotoMinSidePx  = 320
	MaxDimensionPx  = 20000
	PhotoUploadName = "photo"
)

// PhotoContentTypes are the accepted upload types (PHO-2) with the file extension each gets.
var PhotoContentTypes = map[string]string{
	"image/jpeg": "jpg",
	"image/png":  "png",
	"image/webp": "webp",
	"image/heic": "heic",
}

// URL lifetimes: member photo reads (PHO-10) and the admin console (ADM-19).
const (
	PhotoURLTTL      = 15 * time.Minute
	AdminPhotoURLTTL = 10 * time.Minute
)
