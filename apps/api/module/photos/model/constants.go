package model

import (
	"crypto/sha256"
	"encoding/hex"
	"time"
)

// PRO-20, PRO-21: packages/core PHOTO_LIMITS.
const (
	PhotosMin       = 2
	PhotosMax       = 9
	PhotoMaxBytes   = 10 * 1024 * 1024
	PhotoMinSidePx  = 320
	MaxDimensionPx  = 20000
	PhotoUploadName = "photo"
)

// PhotoContentTypes are the accepted upload types (PRO-21) with the file extension each gets.
var PhotoContentTypes = map[string]string{
	"image/jpeg": "jpg",
	"image/png":  "png",
	"image/webp": "webp",
	"image/heic": "heic",
}

// PRO-150: packages/core PROFILE_VIDEO_LIMITS.
const (
	VideoMaxBytes      = 30 * 1024 * 1024
	VideoMaxDurationMs = 15_000
)

// VideoContentTypes are the accepted video types (PRO-150) with their extension.
var VideoContentTypes = map[string]string{
	"video/mp4":       "mp4",
	"video/quicktime": "mov",
	"video/webm":      "webm",
}

// MAT-27: the server-made likes-you blur (also Top Picks' locked tiles).
const (
	LikesYouBlurWidthPx = 48
	LikesYouBlurSigma   = 8
	LikesYouBlurQuality = 40
)

// URL lifetimes: member photo reads and the admin console (ADM-19).
const (
	PhotoURLTTL      = time.Hour
	AdminPhotoURLTTL = 10 * time.Minute
)

// BlurKey is the storage key of a photo's blurred copy: the photo id is hashed so neither the key
// nor its URL names the original; it sits under the owner's derived/ prefix.
func BlurKey(userID, photoID string) string {
	sum := sha256.Sum256([]byte(photoID))
	return "derived/" + userID + "/blur/" + hex.EncodeToString(sum[:])[:40] + ".jpg"
}
