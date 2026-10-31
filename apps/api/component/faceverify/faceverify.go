// Package faceverify compares a selfie with a member's approved photos (MOD-68, MOD-69).
// Implementations live in sub-packages: stub/ (decides by storage key) and rekognition/.
package faceverify

import "context"

// Image is a stored image: its logical key and bucket, and its bytes as an EXIF-free JPEG of at
// most 2048 px (read and prepared by the caller).
type Image struct {
	StorageKey string
	Bucket     string
	Bytes      []byte
}

// Result is the outcome of one comparison.
type Result struct {
	// Faces is the number of faces in the selfie at confidence >= 90.
	Faces int
	// Similarity is the best 0..100 score of the selfie against any reference.
	Similarity float64
}

// Verifier compares faces.
type Verifier interface {
	Name() string
	Compare(ctx context.Context, selfie Image, references []Image) (Result, error)
}
