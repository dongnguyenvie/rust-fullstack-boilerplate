// Package model holds the admin module's entities, errors and constants.
package model

import "time"

// Account is a staff account (table admin_accounts).
type Account struct {
	ID                 string `gorm:"primaryKey"`
	Email              string
	PasswordHash       string
	MustChangePassword bool
	Role               string
	Status             string
	TotpSecretEnc      *string
	TotpPendingEnc     *string
	TotpEnabledAt      *time.Time
	FailedAttempts     int
	FailedWindowStart  *time.Time
	LockedUntil        *time.Time
	LastSignInAt       *time.Time
	CreatedByID        *string
	CreatedAt          time.Time
	UpdatedAt          time.Time
}

// TableName is admin_accounts.
func (Account) TableName() string { return "admin_accounts" }

// TotpEnrolled reports an active authenticator.
func (a Account) TotpEnrolled() bool { return a.TotpEnabledAt != nil && a.TotpSecretEnc != nil }

// Session is one staff sign-in (table admin_sessions).
type Session struct {
	ID                       string `gorm:"primaryKey"`
	AdminID                  string
	RefreshTokenHash         string
	PreviousRefreshTokenHash *string
	ExpiresAt                time.Time
	RevokedAt                *time.Time
	LastUsedAt               time.Time
	IP                       *string `gorm:"column:ip"`
	UserAgent                *string
	CreatedAt                time.Time
}

// TableName is admin_sessions.
func (Session) TableName() string { return "admin_sessions" }

// RecoveryCode is a single-use TOTP recovery code (table admin_recovery_codes).
type RecoveryCode struct {
	ID        string `gorm:"primaryKey"`
	AdminID   string
	CodeHash  string
	UsedAt    *time.Time
	CreatedAt time.Time
}

// TableName is admin_recovery_codes.
func (RecoveryCode) TableName() string { return "admin_recovery_codes" }

// AuditEvent is a row of the append-only audit log (table admin_audit_events).
type AuditEvent struct {
	ID           string `gorm:"primaryKey"`
	ActorID      *string
	Action       string
	EntityType   string
	EntityID     *string
	TargetUserID *string
	RequestID    *string
	BeforeState  *string `gorm:"type:jsonb"`
	AfterState   *string `gorm:"type:jsonb"`
	CreatedAt    time.Time
}

// TableName is admin_audit_events.
func (AuditEvent) TableName() string { return "admin_audit_events" }

// DailyMetric is one stored aggregate of the dashboard (table daily_metrics).
type DailyMetric struct {
	ID           string    `gorm:"primaryKey"`
	Date         time.Time `gorm:"type:date"`
	Metric       string
	DimensionKey string
	Dimensions   string `gorm:"type:jsonb"`
	Value        float64
	ComputedAt   time.Time
	CreatedAt    time.Time
}

// TableName is daily_metrics.
func (DailyMetric) TableName() string { return "daily_metrics" }
