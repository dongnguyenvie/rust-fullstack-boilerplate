package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/users/model"
)

// MyDataExportStore is what reading the latest export needs from storage.
type MyDataExportStore interface {
	LatestExport(ctx context.Context, userID string) (*model.DataExport, error)
}

// DataExport is the member's export; the file key is never exposed.
type DataExport struct {
	ID          string
	Status      enum.DataExportStatus
	RequestedAt time.Time
	ReadyAt     *time.Time
	ExpiresAt   *time.Time
}

func toDataExport(r *model.DataExport) *DataExport {
	if r == nil {
		return nil
	}
	return &DataExport{ID: r.ID, Status: enum.DataExportStatus(r.Status), RequestedAt: r.RequestedAt, ReadyAt: r.ReadyAt, ExpiresAt: r.ExpiresAt}
}

// MyDataExport is the latest export, or nil (ACC-145).
type MyDataExport struct{ store MyDataExportStore }

// NewMyDataExport returns the use case.
func NewMyDataExport(store MyDataExportStore, _ Deps) *MyDataExport {
	return &MyDataExport{store: store}
}

// Run returns the latest export.
func (u *MyDataExport) Run(ctx context.Context, userID string) (*DataExport, error) {
	r, err := u.store.LatestExport(ctx, userID)
	if err != nil {
		return nil, err
	}
	return toDataExport(r), nil
}
