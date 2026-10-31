package biz

import (
	"context"

	"api/module/safety/model"
)

// ContactExcludedStore is what the exclusion read needs from storage.
type ContactExcludedStore interface {
	// ExcludedByContacts are the members the viewer blocked by contact, and the owners who did so
	// to the viewer (SAF-51).
	ExcludedByContacts(ctx context.Context, viewerID string) ([]string, error)
}

// ContactExcluded is SAF-51: members the viewer must not see and members who must not see the
// viewer, by contact hash. Stale index entries are refreshed first (SAF-54).
type ContactExcluded struct {
	store ContactExcludedStore
	index *ContactIndex
}

// NewContactExcluded returns the use case.
func NewContactExcluded(store ContactExcludedStore, index *ContactIndex) *ContactExcluded {
	return &ContactExcluded{store: store, index: index}
}

// Run lists the excluded members of viewerID.
func (u *ContactExcluded) Run(ctx context.Context, viewerID string) ([]string, error) {
	if err := u.index.Ensure(ctx, viewerID); err != nil {
		return nil, err
	}
	if err := u.index.Refresh(ctx, model.IndexBatch); err != nil {
		return nil, err
	}
	return u.store.ExcludedByContacts(ctx, viewerID)
}
