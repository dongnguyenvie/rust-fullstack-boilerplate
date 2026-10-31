// Package crypto is field encryption (AES-256-GCM, key APP_ENCRYPTION_KEY) and HMAC helpers.
// The ciphertext format is the NestJS one, base64(iv):base64(tag):base64(ciphertext), so values
// it encrypted decrypt here.
package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
)

const (
	ivLen  = 12
	tagLen = 16
)

// Errors of the cipher.
var (
	ErrNoKey      = errors.New("crypto: APP_ENCRYPTION_KEY is not set (openssl rand -base64 32)")
	ErrMalformed  = errors.New("crypto: malformed ciphertext")
	ErrDecryption = errors.New("crypto: decryption failed")
)

// Cipher encrypts short strings (TOTP secrets, tokens) for storage.
type Cipher interface {
	Encrypt(plaintext string) (string, error)
	Decrypt(ciphertext string) (string, error)
}

// AESGCM is the AES-256-GCM Cipher. A zero key fails every call with ErrNoKey, so the app boots
// without a key outside production and only the first use fails.
type AESGCM struct {
	aead cipher.AEAD
}

var _ Cipher = (*AESGCM)(nil)

// NewAESGCM reads a base64 32-byte key; an empty key gives a cipher that refuses with ErrNoKey.
func NewAESGCM(keyB64 string) (*AESGCM, error) {
	if keyB64 == "" {
		return &AESGCM{}, nil
	}
	key, err := base64.StdEncoding.DecodeString(keyB64)
	if err != nil {
		return nil, fmt.Errorf("crypto: APP_ENCRYPTION_KEY: %w", err)
	}
	if len(key) != 32 {
		return nil, fmt.Errorf("crypto: APP_ENCRYPTION_KEY must decode to 32 bytes (got %d)", len(key))
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	aead, err := cipher.NewGCMWithTagSize(block, tagLen)
	if err != nil {
		return nil, err
	}
	return &AESGCM{aead: aead}, nil
}

// Encrypt implements Cipher.
func (c *AESGCM) Encrypt(plaintext string) (string, error) {
	if c.aead == nil {
		return "", ErrNoKey
	}
	iv := make([]byte, ivLen)
	if _, err := rand.Read(iv); err != nil {
		return "", err
	}
	sealed := c.aead.Seal(nil, iv, []byte(plaintext), nil)
	body, tag := sealed[:len(sealed)-tagLen], sealed[len(sealed)-tagLen:]
	enc := base64.StdEncoding
	return enc.EncodeToString(iv) + ":" + enc.EncodeToString(tag) + ":" + enc.EncodeToString(body), nil
}

// Decrypt implements Cipher.
func (c *AESGCM) Decrypt(ciphertext string) (string, error) {
	if c.aead == nil {
		return "", ErrNoKey
	}
	parts := strings.Split(ciphertext, ":")
	if len(parts) != 3 {
		return "", ErrMalformed
	}
	enc := base64.StdEncoding
	iv, err1 := enc.DecodeString(parts[0])
	tag, err2 := enc.DecodeString(parts[1])
	body, err3 := enc.DecodeString(parts[2])
	if err := errors.Join(err1, err2, err3); err != nil || len(iv) != ivLen || len(tag) != tagLen {
		return "", ErrMalformed
	}
	plain, err := c.aead.Open(nil, iv, append(body, tag...), nil)
	if err != nil {
		return "", ErrDecryption
	}
	return string(plain), nil
}

// HMACSHA256 returns the hex HMAC-SHA256 of msg under key.
func HMACSHA256(key, msg []byte) string {
	m := hmac.New(sha256.New, key)
	m.Write(msg)
	return hex.EncodeToString(m.Sum(nil))
}

// EqualHex compares two hex digests in constant time.
func EqualHex(a, b string) bool {
	return hmac.Equal([]byte(a), []byte(b))
}

// SHA256Hex is the hex SHA-256 of msg (e.g. hashed IPs, suppressed addresses).
func SHA256Hex(msg []byte) string {
	sum := sha256.Sum256(msg)
	return hex.EncodeToString(sum[:])
}
