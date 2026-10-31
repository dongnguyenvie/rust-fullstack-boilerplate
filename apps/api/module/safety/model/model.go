// Package model holds the safety module's entities, errors, events, jobs and constants.
package model

import (
	"encoding/json"
	"time"

	"github.com/lib/pq"

	"api/internal/enum"
)

// Block is a row of `blocks` (SAF-1..8). There is no unblock; rows go with the account purge.
type Block struct {
	ID        string    `gorm:"column:id;primaryKey"`
	BlockerID string    `gorm:"column:blocker_id"`
	BlockedID string    `gorm:"column:blocked_id"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// Report is a row of `reports` (SAF-9..17).
type Report struct {
	ID             string                  `gorm:"column:id;primaryKey"`
	ReporterID     string                  `gorm:"column:reporter_id"`
	ReportedID     string                  `gorm:"column:reported_id"`
	Reasons        pq.StringArray          `gorm:"column:reasons;type:text[]"`
	Details        *string                 `gorm:"column:details"`
	Context        enum.ReportContext      `gorm:"column:context"`
	ConversationID *string                 `gorm:"column:conversation_id"`
	Status         enum.ReportStatus       `gorm:"column:status"`
	Priority       enum.ModerationPriority `gorm:"column:priority"`
	IsLowTrust     bool                    `gorm:"column:is_low_trust"`
	Resolution     *enum.ReportResolution  `gorm:"column:resolution"`
	ResolvedByID   *string                 `gorm:"column:resolved_by_id"`
	ResolvedAt     *time.Time              `gorm:"column:resolved_at"`
	CreatedAt      time.Time               `gorm:"column:created_at"`
	UpdatedAt      time.Time               `gorm:"column:updated_at"`
}

// ReportSnapshot is a row of `report_snapshots`: the immutable evidence of one filing (SAF-34).
type ReportSnapshot struct {
	ID              string          `gorm:"column:id;primaryKey"`
	ReportID        string          `gorm:"column:report_id"`
	ProfileSnapshot json.RawMessage `gorm:"column:profile_snapshot;type:jsonb"`
	ChatSnapshot    json.RawMessage `gorm:"column:chat_snapshot;type:jsonb"`
	CreatedAt       time.Time       `gorm:"column:created_at"`
}

// UserFlag is a row of `user_flags`: one unresolved per member and type (SAF-38).
type UserFlag struct {
	ID         string                  `gorm:"column:id;primaryKey"`
	UserID     string                  `gorm:"column:user_id"`
	Type       enum.UserFlagType       `gorm:"column:type"`
	Priority   enum.ModerationPriority `gorm:"column:priority"`
	Details    json.RawMessage         `gorm:"column:details;type:jsonb"`
	Resolution *string                 `gorm:"column:resolution"`
	CreatedAt  time.Time               `gorm:"column:created_at"`
	ResolvedAt *time.Time              `gorm:"column:resolved_at"`
	UpdatedAt  time.Time               `gorm:"column:updated_at"`
}

// OffensiveSendConfirmation is a row of `offensive_send_confirmations` (CHA-65): ids only.
type OffensiveSendConfirmation struct {
	ID             string    `gorm:"column:id;primaryKey"`
	UserID         string    `gorm:"column:user_id"`
	ConversationID string    `gorm:"column:conversation_id"`
	MessageID      string    `gorm:"column:message_id"`
	CreatedAt      time.Time `gorm:"column:created_at"`
}

// ContactBlock is a row of `contact_blocks` (SAF-50).
type ContactBlock struct {
	ID            string    `gorm:"column:id;primaryKey"`
	OwnerID       string    `gorm:"column:owner_id"`
	Kind          string    `gorm:"column:kind"`
	Hash          string    `gorm:"column:hash"`
	PepperVersion string    `gorm:"column:pepper_version"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// ContactIdentityHash is a row of `contact_identity_hashes` (SAF-51).
type ContactIdentityHash struct {
	ID            string    `gorm:"column:id;primaryKey"`
	UserID        string    `gorm:"column:user_id"`
	Kind          string    `gorm:"column:kind"`
	Hash          string    `gorm:"column:hash"`
	PepperVersion string    `gorm:"column:pepper_version"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// ContactIndexState is a row of `contact_index_states` (SAF-54). IndexedAt is the change stamp of
// the identities it was built from, so the maximum is a watermark for the lazy re-index.
type ContactIndexState struct {
	UserID        string    `gorm:"column:user_id;primaryKey"`
	PepperVersion string    `gorm:"column:pepper_version"`
	IndexedAt     time.Time `gorm:"column:indexed_at"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// TableName is the table of Block.
func (Block) TableName() string { return "blocks" }

// TableName is the table of Report.
func (Report) TableName() string { return "reports" }

// TableName is the table of ReportSnapshot.
func (ReportSnapshot) TableName() string { return "report_snapshots" }

// TableName is the table of UserFlag.
func (UserFlag) TableName() string { return "user_flags" }

// TableName is the table of OffensiveSendConfirmation.
func (OffensiveSendConfirmation) TableName() string { return "offensive_send_confirmations" }

// TableName is the table of ContactBlock.
func (ContactBlock) TableName() string { return "contact_blocks" }

// TableName is the table of ContactIdentityHash.
func (ContactIdentityHash) TableName() string { return "contact_identity_hashes" }

// TableName is the table of ContactIndexState.
func (ContactIndexState) TableName() string { return "contact_index_states" }
