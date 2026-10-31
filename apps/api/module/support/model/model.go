// Package model holds the entities, limits and errors of the support module.
package model

import (
	"net/http"
	"time"

	"api/common/apperror"
	"api/internal/enum"
)

// Limits (APP-15, APP-18).
const (
	MessageMin  = 10
	MessageMax  = 2000
	NoteMax     = 2000
	SubmitLimit = 5
	// SubmitWindow is the window of SubmitLimit per member (per IP when signed out).
	SubmitWindow = 24 * time.Hour
	// AttachmentURLTTL is the lifetime of the screenshot URL handed to the admin console (APP-20b).
	AttachmentURLTTL = 10 * time.Minute
)

// Audit vocabulary of this module.
const (
	AuditEntitySupportRequest = "SupportRequest"
	AuditActionClose          = "support_request.close"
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

// Member is the account behind a signed-in request.
type Member struct {
	Email     *string
	FirstName *string
}

// Errors of the module.
var (
	ErrEmailRequired     = apperror.New(http.StatusBadRequest, apperror.CodeEmailRequired, "")
	ErrNotFound          = apperror.NotFound("support request not found")
	ErrAlreadyClosed     = apperror.New(http.StatusBadRequest, apperror.CodeAlreadyClosed, "")
	ErrNoteRequired      = apperror.New(http.StatusBadRequest, apperror.CodeNoteRequired, "")
	ErrNoRecipient       = apperror.New(http.StatusBadRequest, apperror.CodeNoRecipient, "")
	ErrInvalidAttachment = apperror.New(http.StatusBadRequest, apperror.CodeInvalidAttachment, "")
)
