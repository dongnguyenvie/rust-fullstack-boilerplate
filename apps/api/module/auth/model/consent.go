package model

import "time"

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
