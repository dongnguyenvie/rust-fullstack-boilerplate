package biz

import (
	"context"
	"strings"

	"api/module/files/model"
)

// PublicURL is the URL of a public file's object, or "" when the file is private or the bucket has
// no public base URL.
func PublicURL(d Deps, f model.File) string {
	base := strings.TrimRight(d.PublicURL, "/")
	if !f.IsPublic || base == "" {
		return ""
	}
	if prefix := strings.Trim(d.KeyPrefix, "/"); prefix != "" {
		return base + "/" + prefix + "/" + f.StorageKey
	}
	return base + "/" + f.StorageKey
}

// ownedFinder is the one read the owner-scoped use cases share.
type ownedFinder interface {
	FindOwned(ctx context.Context, id, userID string) (model.File, bool, error)
}

// owned is the file of the user, or a not-found error.
func owned(ctx context.Context, store ownedFinder, id, userID string) (model.File, error) {
	f, ok, err := store.FindOwned(ctx, id, userID)
	if err != nil {
		return model.File{}, err
	}
	if !ok {
		return model.File{}, model.ErrFileNotFound
	}
	return f, nil
}
