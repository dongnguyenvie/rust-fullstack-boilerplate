// Package stub is the screening provider without a vendor: it approves everything except a storage
// key containing `nsfw` (rejected, Explicit Nudity 99) or `review` (queued, Suggestive 70), and
// sees no face in a key containing `noface` (MOD-29, MOD-72).
package stub

import (
	"context"
	"strings"

	"api/component/screening"
)

// Name is the provider name.
const Name = "stub"

func labelsFor(key string) []screening.Label {
	key = strings.ToLower(key)
	switch {
	case strings.Contains(key, "nsfw"):
		return []screening.Label{{Name: "Explicit Nudity", Confidence: 99}}
	case strings.Contains(key, "review"):
		return []screening.Label{{Name: "Suggestive", Confidence: 70}}
	}
	return []screening.Label{}
}

// Photo is the stub photo screener.
type Photo struct{}

var _ screening.Photo = Photo{}

// Name implements screening.Photo.
func (Photo) Name() string { return Name }

// Screen implements screening.Photo.
func (Photo) Screen(_ context.Context, img screening.Image) (screening.Result, error) {
	res := screening.Result{Labels: labelsFor(img.StorageKey)}
	if img.DetectFaces {
		faces := 1
		if strings.Contains(strings.ToLower(img.StorageKey), "noface") {
			faces = 0
		}
		res.Faces = &faces
	}
	return res, nil
}

// Video is the stub video screener.
type Video struct{}

var _ screening.Video = Video{}

// Name implements screening.Video.
func (Video) Name() string { return Name }

// Screen implements screening.Video.
func (Video) Screen(_ context.Context, key, _ string) ([]screening.Label, error) {
	return labelsFor(key), nil
}
