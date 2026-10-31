// Package model holds the entities, limits and errors of the support module.
package model

import (
	"time"

	"api/internal/enum"
)

// Request is one support or feedback request (table support_requests).
type Request struct {
	ID               string `gorm:"primaryKey"`
	UserID           *string
	Email            *string
	Category         enum.SupportCategory
	Message          string
	AppVersion       *string
	Platform         *string
	Locale           *string
	AttachmentFileID *string
	Status           enum.SupportRequestStatus
	AdminNote        *string
	ClosedByID       *string `gorm:"column:closed_by_id"`
	ClosedAt         *time.Time
	CreatedAt        time.Time
}

// TableName is the table of the entity.
func (Request) TableName() string { return "support_requests" }
