// Package port is what other modules may use of the appconfig module.
package port

import "context"

// Legal gives the legal document versions a member must accept.
type Legal interface {
	// ConsentVersions are the current Terms and Privacy versions (ACC-25..27).
	ConsentVersions(ctx context.Context) (terms, privacy string, err error)
}
