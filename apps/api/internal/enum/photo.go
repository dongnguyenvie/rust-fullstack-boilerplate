// Code mirrored from packages/core/src/enums/photo.enum.ts; keep the values in sync.

package enum

// PhotoModerationStatus mirrors PhotoModerationStatus (packages/core enums/photo.enum.ts).
//
// CHA-8: processing state of a chat photo (`Message.photoStatus`).
type PhotoModerationStatus string

// PhotoModerationStatus values.
const (
	PhotoModerationStatusPending  PhotoModerationStatus = "PENDING"
	PhotoModerationStatusApproved PhotoModerationStatus = "APPROVED"
	PhotoModerationStatusRejected PhotoModerationStatus = "REJECTED"
)

// PhotoModerationStatusValues lists every PhotoModerationStatus.
var PhotoModerationStatusValues = []PhotoModerationStatus{PhotoModerationStatusPending, PhotoModerationStatusApproved, PhotoModerationStatusRejected}
