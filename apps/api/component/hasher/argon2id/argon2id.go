// Package argon2id hashes passwords with Argon2id in the PHC string format
// ($argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>), the format of the node `argon2` hashes the
// NestJS API stored, so existing admin passwords verify.
package argon2id

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"

	"golang.org/x/crypto/argon2"

	"api/component/hasher"
)

// ErrMalformed is returned for a hash that is not an Argon2id PHC string.
var ErrMalformed = errors.New("argon2id: malformed hash")

// Params are the cost parameters of new hashes.
type Params struct {
	Memory  uint32 // KiB
	Time    uint32
	Threads uint8
	SaltLen uint32
	KeyLen  uint32
}

// DefaultParams match node-argon2's defaults.
var DefaultParams = Params{Memory: 64 * 1024, Time: 3, Threads: 4, SaltLen: 16, KeyLen: 32}

// Hasher is an Argon2id hasher.Hasher.
type Hasher struct{ p Params }

var _ hasher.Hasher = Hasher{}

// New returns a hasher with p.
func New(p Params) Hasher { return Hasher{p: p} }

var b64 = base64.RawStdEncoding

// Hash implements hasher.Hasher.
func (h Hasher) Hash(password string) (string, error) {
	salt := make([]byte, h.p.SaltLen)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}
	key := argon2.IDKey([]byte(password), salt, h.p.Time, h.p.Memory, h.p.Threads, h.p.KeyLen)
	return fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s",
		argon2.Version, h.p.Memory, h.p.Time, h.p.Threads, b64.EncodeToString(salt), b64.EncodeToString(key)), nil
}

// Verify implements hasher.Hasher.
func (h Hasher) Verify(password, encoded string) (bool, error) {
	parts := strings.Split(encoded, "$")
	if len(parts) != 6 || parts[1] != "argon2id" {
		return false, ErrMalformed
	}
	var version int
	if _, err := fmt.Sscanf(parts[2], "v=%d", &version); err != nil || version != argon2.Version {
		return false, ErrMalformed
	}
	var p Params
	if _, err := fmt.Sscanf(parts[3], "m=%d,t=%d,p=%d", &p.Memory, &p.Time, &p.Threads); err != nil {
		return false, ErrMalformed
	}
	salt, err := b64.DecodeString(parts[4])
	if err != nil {
		return false, ErrMalformed
	}
	want, err := b64.DecodeString(parts[5])
	if err != nil {
		return false, ErrMalformed
	}
	got := argon2.IDKey([]byte(password), salt, p.Time, p.Memory, p.Threads, uint32(len(want))) //nolint:gosec // len of a decoded hash fits
	return subtle.ConstantTimeCompare(got, want) == 1, nil
}
