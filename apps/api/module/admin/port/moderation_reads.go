package port

import "context"

// ModerationReads answers the moderation module's reads of staff accounts, one query per call.
type ModerationReads interface {
	// StaffEmails are the emails of the staff accounts among ids, by id.
	StaffEmails(ctx context.Context, ids []string) (map[string]string, error)
}
