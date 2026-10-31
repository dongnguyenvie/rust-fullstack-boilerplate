package model

import "time"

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
