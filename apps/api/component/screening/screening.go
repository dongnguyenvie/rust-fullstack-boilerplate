// Package screening classifies profile photos, chat photos and videos for the moderation module
// (MOD-3, MOD-29, MOD-71..73). Implementations live in sub-packages: stub/ (decides by storage
// key, the default outside production) and rekognition/ (AWS Rekognition).
package screening

import "context"

// Label is one moderation label of a provider, on the provider's 0..100 confidence scale.
type Label struct {
	Name       string  `json:"name"`
	Parent     string  `json:"parent"`
	Confidence float64 `json:"confidence"`
}

// Image is what a photo screening reads. Bytes, when set, are an EXIF-free JPEG of at most 2048 px.
type Image struct {
	// StorageKey is the logical key of the object (no key prefix).
	StorageKey string
	Bucket     string
	Bytes      []byte
	// DetectFaces asks for the face count too (MOD-5, the main photo only).
	DetectFaces bool
}

// Result is the answer of a photo screening. Faces is nil when DetectFaces was not asked.
type Result struct {
	Labels []Label
	Faces  *int
}

// Photo screens one still image.
type Photo interface {
	Name() string
	Screen(ctx context.Context, img Image) (Result, error)
}

// Video screens one clip stored in the bucket.
type Video interface {
	Name() string
	// Screen returns the labels aggregated per name as the highest confidence anywhere in the clip.
	Screen(ctx context.Context, storageKey, bucket string) ([]Label, error)
}
