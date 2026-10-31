// Package model holds the users entities (the member row, identities, data exports, passports,
// underage blocks), errors, events and constants.
package model

import (
	"time"

	"github.com/lib/pq"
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
	Birthday              *time.Time `gorm:"type:date"`
	BirthdayConfirmedAt   *time.Time
	Gender                *string
	InterestedIn          pq.StringArray `gorm:"type:text[]"`
	Lat                   *float64
	Lng                   *float64
	LocationUpdatedAt     *time.Time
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

// Identity is one sign-in method of a member (ACC-20).
type Identity struct {
	ID              string `gorm:"primaryKey"`
	UserID          string
	Provider        string
	ProviderUserID  string
	Email           *string
	EmailVerified   bool
	RefreshTokenEnc *string
	ClientID        *string
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

// TableName is the identities table.
func (Identity) TableName() string { return "identities" }

// Session is the part of a device session the admin detail shows.
type Session struct {
	ID         string `gorm:"primaryKey"`
	UserID     string
	DeviceName *string
	Platform   string
	AppVersion *string
	IP         *string `gorm:"column:ip"`
	LastUsedAt time.Time
	CreatedAt  time.Time
}

// TableName is the sessions table.
func (Session) TableName() string { return "sessions" }

// Consent is an accepted document version, for the data export.
type Consent struct {
	ID         string `gorm:"primaryKey"`
	UserID     string
	Document   string
	Version    string
	AcceptedAt time.Time
	Platform   *string
	AppVersion *string
}

// TableName is the consents table.
func (Consent) TableName() string { return "consents" }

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

// Passport is the catalog city a member swipes from (DIS-111).
type Passport struct {
	UserID    string `gorm:"primaryKey"`
	PlaceID   string
	Lat       float64
	Lng       float64
	SetAt     time.Time
	CreatedAt time.Time
}

// TableName is the passports table.
func (Passport) TableName() string { return "passports" }

// PassportRecent is a place the member used (DIS-112).
type PassportRecent struct {
	UserID    string `gorm:"primaryKey"`
	PlaceID   string `gorm:"primaryKey"`
	UsedAt    time.Time
	CreatedAt time.Time
}

// TableName is the passport_recents table.
func (PassportRecent) TableName() string { return "passport_recents" }

// UnderageBlock is the HMAC of an identity value that failed the 18+ check (P1.2, ACC-74).
type UnderageBlock struct {
	ValueHash string `gorm:"primaryKey"`
	ExpiresAt time.Time
	CreatedAt time.Time
}

// TableName is the underage_blocks table.
func (UnderageBlock) TableName() string { return "underage_blocks" }
