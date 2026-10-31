package model

import (
	"time"
)

// ContactIdentityHash is a row of `contact_identity_hashes` (SAF-51).
type ContactIdentityHash struct {
	ID            string    `gorm:"column:id;primaryKey"`
	UserID        string    `gorm:"column:user_id"`
	Kind          string    `gorm:"column:kind"`
	Hash          string    `gorm:"column:hash"`
	PepperVersion string    `gorm:"column:pepper_version"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// TableName is the table of ContactIdentityHash.
func (ContactIdentityHash) TableName() string { return "contact_identity_hashes" }
