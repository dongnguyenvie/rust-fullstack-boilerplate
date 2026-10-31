package model

import "time"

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
