// Package validate holds the input checks huma's schema tags cannot express. Each returns a bool;
// the caller refuses with its own error code.
package validate

import (
	"net/mail"
	"regexp"
	"strings"
)

var (
	e164   = regexp.MustCompile(`^\+[1-9][0-9]{6,14}$`)
	semver = regexp.MustCompile(`^[0-9]+\.[0-9]+\.[0-9]+$`)
)

// NormalizeEmail trims and lower-cases an address.
func NormalizeEmail(s string) string { return strings.ToLower(strings.TrimSpace(s)) }

// Email reports a plain address (no display name), at most 254 characters.
func Email(s string) bool {
	if len(s) == 0 || len(s) > 254 {
		return false
	}
	a, err := mail.ParseAddress(s)
	return err == nil && a.Address == s && a.Name == ""
}

// E164 reports a phone number in E.164 form (+84901234567).
func E164(s string) bool { return e164.MatchString(s) }

// Version reports a MAJOR.MINOR.PATCH app version.
func Version(s string) bool { return semver.MatchString(s) }

// OneOf reports whether v is one of the allowed values.
func OneOf[T comparable](v T, allowed ...T) bool {
	for _, a := range allowed {
		if v == a {
			return true
		}
	}
	return false
}
