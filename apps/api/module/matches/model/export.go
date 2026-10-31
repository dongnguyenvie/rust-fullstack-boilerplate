package model

import "time"

// ExportMatch is one of the member's matches in matches.json of the data export (ACC-141), a file
// format like an event payload; OtherID is resolved to a first name by the export.
type ExportMatch struct {
	ID        string     `json:"id"`
	OtherID   string     `json:"-"`
	MatchedAt time.Time  `json:"matchedAt"`
	SuperLike bool       `json:"superLike"`
	EndedAt   *time.Time `json:"endedAt"`
	EndedByMe bool       `json:"endedByMe"`
}
