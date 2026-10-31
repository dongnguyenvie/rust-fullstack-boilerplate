package model

import (
	"time"

	"api/internal/enum"
)

// Consent is the current marketing email consent of a member (table marketing_consents).
type Consent struct {
	UserID    string `gorm:"primaryKey"`
	OptIn     bool
	Source    enum.MarketingConsentSource
	ChangedAt time.Time
	CreatedAt time.Time
}

// TableName is the table of the entity.
func (Consent) TableName() string { return "marketing_consents" }

// ConsentEvent is one change of consent (table marketing_consent_events), append only.
type ConsentEvent struct {
	ID        string `gorm:"primaryKey"`
	UserID    string
	OptIn     bool
	Source    enum.MarketingConsentSource
	IP        *string `gorm:"column:ip"`
	UserAgent *string
	CreatedAt time.Time
}

// TableName is the table of the entity.
func (ConsentEvent) TableName() string { return "marketing_consent_events" }

// Suppression is an address that must not get marketing mail; keyed by the hash of the address.
type Suppression struct {
	EmailHash string `gorm:"primaryKey"`
	Reason    enum.MarketingConsentSource
	CreatedAt time.Time
}

// TableName is the table of the entity.
func (Suppression) TableName() string { return "email_suppressions" }
