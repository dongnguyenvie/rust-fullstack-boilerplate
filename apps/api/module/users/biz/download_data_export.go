package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/model"
)

// DownloadDataExportStore is what the download needs from storage.
type DownloadDataExportStore interface {
	FindExport(ctx context.Context, id string) (*model.DataExport, error)
}

// DownloadDataExport is ACC-143: a storage URL valid 5 minutes for the member's own, ready export.
type DownloadDataExport struct {
	store DownloadDataExportStore
	d     Deps
}

// NewDownloadDataExport returns the use case.
func NewDownloadDataExport(store DownloadDataExportStore, d Deps) *DownloadDataExport {
	return &DownloadDataExport{store: store, d: d}
}

// Run returns the URL.
func (u *DownloadDataExport) Run(ctx context.Context, userID, id string) (string, error) {
	r, err := u.store.FindExport(ctx, id)
	if err != nil {
		return "", err
	}
	if r == nil || r.UserID != userID {
		return "", model.ErrNotFound
	}
	if r.Status == string(enum.DataExportStatusExpired) || (r.ExpiresAt != nil && !r.ExpiresAt.After(u.d.Clock.Now())) {
		return "", model.ErrExportExpired
	}
	if r.Status != string(enum.DataExportStatusReady) || r.StorageKey == nil {
		return "", model.ErrExportNotReady
	}
	return u.d.Uploads.PresignGet(ctx, *r.StorageKey, model.ExportDownloadURLTTL)
}
