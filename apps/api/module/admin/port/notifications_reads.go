package port

import "context"

// NotificationsReads answers the notifications module's reads of staff accounts (MKT-13).
type NotificationsReads interface {
	// AdminEmail is the address of the staff account, or false when there is none.
	AdminEmail(ctx context.Context, adminID string) (string, bool, error)
}
