package biz

import (
	"context"
	"time"
)

// ExportBlock is a block the member made, in blocks_reports_made.json (ACC-141).
type ExportBlock struct {
	BlockedID string    `json:"-"`
	At        time.Time `json:"at"`
}

// ExportReport is a report the member filed.
type ExportReport struct {
	ReportedID string    `json:"-"`
	Reasons    []string  `json:"reasons"`
	Details    *string   `json:"details"`
	Context    string    `json:"context"`
	Status     string    `json:"status"`
	At         time.Time `json:"at"`
}

// Export is the safety part of the member's data export: what the member did, never what was
// done about them.
type Export struct {
	Blocks  []ExportBlock
	Reports []ExportReport
}

// ExportStore is what the export needs from storage.
type ExportStore interface {
	Export(ctx context.Context, userID string) (Export, error)
}

// ExportMember is the safety part of the data export (ACC-141).
type ExportMember struct{ store ExportStore }

// NewExportMember returns the use case.
func NewExportMember(store ExportStore) *ExportMember { return &ExportMember{store: store} }

// Run lists the blocks the member made and the reports they filed, oldest first.
func (u *ExportMember) Run(ctx context.Context, userID string) (Export, error) {
	return u.store.Export(ctx, userID)
}
