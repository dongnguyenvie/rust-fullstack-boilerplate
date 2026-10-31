package biz

import (
	"context"

	"api/module/files/model"
)

// GetFileStore is what GetFile needs from storage.
type GetFileStore interface {
	FindOwned(ctx context.Context, id, userID string) (model.File, bool, error)
}

// GetFile returns a file of the user.
type GetFile struct{ store GetFileStore }

// NewGetFile returns the use case.
func NewGetFile(store GetFileStore, _ Deps) *GetFile { return &GetFile{store: store} }

// Run returns the file, or a not-found error when it is not the user's.
func (u *GetFile) Run(ctx context.Context, id, userID string) (model.File, error) {
	return owned(ctx, u.store, id, userID)
}
