// Package model holds the auth entities (the account tables auth reads and writes), its errors,
// events and constants.
package model

import "time"

// Member is the users row as sign-in reads and creates it.
type Member struct {
	ID                    string `gorm:"primaryKey"`
	Email                 string
	Phone                 *string
	Name                  *string
	Status                string
	SuspendedUntil        *time.Time
	DeletedAt             *time.Time
	PurgeAfter            *time.Time
	PurgedAt              *time.Time
	OnboardingCompletedAt *time.Time
	CreatedAt             time.Time
	UpdatedAt             time.Time
}

// TableName is the users table.
func (Member) TableName() string { return "users" }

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

// Session is a device session (ACC-30..39).
type Session struct {
	ID                       string `gorm:"primaryKey"`
	UserID                   string
	DeviceID                 string
	DeviceName               *string
	Platform                 string
	AppVersion               *string
	RefreshTokenHash         string
	PreviousRefreshTokenHash *string
	ExpiresAt                time.Time
	LastUsedAt               time.Time
	RevokedAt                *time.Time
	IP                       *string `gorm:"column:ip"`
	UserAgent                *string
	CreatedAt                time.Time
	UpdatedAt                time.Time
}

// TableName is the sessions table.
func (Session) TableName() string { return "sessions" }

// Consent is one accepted legal document version (ACC-26).
type Consent struct {
	ID         string `gorm:"primaryKey"`
	UserID     string
	Document   string
	Version    string
	AcceptedAt time.Time
	CreatedAt  time.Time
	IP         *string `gorm:"column:ip"`
	UserAgent  *string
	Platform   *string
	AppVersion *string
}

// TableName is the consents table.
func (Consent) TableName() string { return "consents" }
