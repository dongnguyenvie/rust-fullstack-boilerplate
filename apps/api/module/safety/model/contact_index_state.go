package model

import (
	"time"
)

// ContactIndexState is a row of `contact_index_states` (SAF-54). IndexedAt is the change stamp of
// the identities it was built from, so the maximum is a watermark for the lazy re-index.
type ContactIndexState struct {
	UserID        string    `gorm:"column:user_id;primaryKey"`
	PepperVersion string    `gorm:"column:pepper_version"`
	IndexedAt     time.Time `gorm:"column:indexed_at"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// TableName is the table of ContactIndexState.
func (ContactIndexState) TableName() string { return "contact_index_states" }
