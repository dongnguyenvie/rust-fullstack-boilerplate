// Package port is what other modules may use of the appconfig module.
package port

import (
	"context"

	"api/module/appconfig/biz"
)

// Legal gives the legal document versions a member must accept.
type Legal interface {
	// ConsentVersions are the current Terms and Privacy versions (ACC-25..27).
	ConsentVersions(ctx context.Context) (terms, privacy string, err error)
}

// Adapter implements Legal on the consent versions use case.
type Adapter struct{ uc *biz.ConsentVersions }

var _ Legal = (*Adapter)(nil)

// NewAdapter returns the adapter.
func NewAdapter(uc *biz.ConsentVersions) *Adapter { return &Adapter{uc: uc} }

// ConsentVersions implements Legal.
func (a *Adapter) ConsentVersions(ctx context.Context) (string, string, error) {
	v, err := a.uc.Run(ctx)
	return v.Terms, v.Privacy, err
}
