package biz

import "time"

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
