package model

import (
	"time"
)

// ContactBlock is a row of `contact_blocks` (SAF-50).
type ContactBlock struct {
	ID            string    `gorm:"column:id;primaryKey"`
	OwnerID       string    `gorm:"column:owner_id"`
	Kind          string    `gorm:"column:kind"`
	Hash          string    `gorm:"column:hash"`
	PepperVersion string    `gorm:"column:pepper_version"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// TableName is the table of ContactBlock.
func (ContactBlock) TableName() string { return "contact_blocks" }
