// Package model holds the users entities (the member row, data exports), errors, events and constants.
package model

import (
	"time"
)

// User is the member row.
type User struct {
	ID                    string `gorm:"primaryKey"`
	Email                 string
	Phone                 *string
	Name                  *string
	Status                string
	SuspendedUntil        *time.Time
	FirstName             *string
	LastActiveAt          *time.Time
	TimeZone              string
	Locale                string
	OnboardingCompletedAt *time.Time
	DeletedAt             *time.Time
	PurgeAfter            *time.Time
	PurgedAt              *time.Time
	DeletionReason        *string
	StatusBeforeDeletion  *string
	IsDemo                bool
	CreatedAt             time.Time
	UpdatedAt             time.Time
}

// TableName is the users table.
func (User) TableName() string { return "users" }

// DataExport is a personal data export request (ACC-140..145).
type DataExport struct {
	ID          string `gorm:"primaryKey"`
	UserID      string
	Status      string
	RequestedAt time.Time
	ReadyAt     *time.Time
	ExpiresAt   *time.Time
	StorageKey  *string
	Bucket      *string
	SizeBytes   *int64
	CreatedAt   time.Time
}

// TableName is the data_exports table.
func (DataExport) TableName() string { return "data_exports" }
