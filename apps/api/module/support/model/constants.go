package model

import "time"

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
