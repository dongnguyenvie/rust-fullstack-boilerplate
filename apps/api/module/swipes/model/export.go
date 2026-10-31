package model

import "time"

// ExportSwipe is one swipe the member made, in swipes.json (ACC-141); TargetID is resolved to a
// first name by the export.
type ExportSwipe struct {
	Action   string    `json:"action"`
	TargetID string    `json:"-"`
	At       time.Time `json:"at"`
}
