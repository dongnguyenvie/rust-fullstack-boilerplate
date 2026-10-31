package biz

import (
	"context"
	"encoding/json"

	"api/common/ids"
	"api/component/queue"
	"api/internal/enum"
	"api/module/users/model"
)

// RequestDataExportStore is what asking for an export needs from storage.
type RequestDataExportStore interface {
	// LatestCountedExport is the newest request that did not fail (ACC-140 cooldown).
	LatestCountedExport(ctx context.Context, userID string) (*model.DataExport, error)
	CreateExport(ctx context.Context, row model.DataExport) error
}

type exportJob struct {
	ExportID string `json:"exportId"`
}

// RequestDataExport is ACC-140: one request per 24 hours; a failed one does not count.
type RequestDataExport struct {
	store RequestDataExportStore
	d     Deps
}

// NewRequestDataExport returns the use case.
func NewRequestDataExport(store RequestDataExportStore, d Deps) *RequestDataExport {
	return &RequestDataExport{store: store, d: d}
}

// Run queues the export.
func (u *RequestDataExport) Run(ctx context.Context, userID string) (*DataExport, error) {
	now := u.d.Clock.Now()
	last, err := u.store.LatestCountedExport(ctx, userID)
	if err != nil {
		return nil, err
	}
	if last != nil {
		if retryAt := last.RequestedAt.Add(model.ExportCooldown); retryAt.After(now) {
			return nil, model.ErrExportRateLimited.WithExtra("retryAt", retryAt.UTC())
		}
	}
	row := model.DataExport{ID: ids.New(), UserID: userID, Status: string(enum.DataExportStatusPending), RequestedAt: now, CreatedAt: now}
	if err := u.store.CreateExport(ctx, row); err != nil {
		return nil, err
	}
	raw, err := json.Marshal(exportJob{ExportID: row.ID})
	if err != nil {
		return nil, err
	}
	if _, err := u.d.Jobs.Enqueue(ctx, model.JobBuildDataExport, raw, queue.WithID(model.JobBuildDataExport+":"+row.ID)); err != nil {
		return nil, err
	}
	u.d.Log.InfoContext(ctx, "data_export_requested", "userId", userID, "exportId", row.ID)
	return toDataExport(&row), nil
}
