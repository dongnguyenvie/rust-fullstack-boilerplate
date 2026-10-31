// Package stub is the face verifier without a vendor: one face at similarity 99, except a selfie
// key containing `noface` (no face) or `lowmatch` (similarity 50) (MOD-69).
package stub

import (
	"context"
	"strings"

	"api/component/faceverify"
)

// Name is the provider name.
const Name = "stub"

// Verifier is the stub.
type Verifier struct{}

var _ faceverify.Verifier = Verifier{}

// Name implements faceverify.Verifier.
func (Verifier) Name() string { return Name }

// Compare implements faceverify.Verifier.
func (Verifier) Compare(_ context.Context, selfie faceverify.Image, _ []faceverify.Image) (faceverify.Result, error) {
	key := strings.ToLower(selfie.StorageKey)
	switch {
	case strings.Contains(key, "noface"):
		return faceverify.Result{}, nil
	case strings.Contains(key, "lowmatch"):
		return faceverify.Result{Faces: 1, Similarity: 50}, nil
	}
	return faceverify.Result{Faces: 1, Similarity: 99}, nil
}
