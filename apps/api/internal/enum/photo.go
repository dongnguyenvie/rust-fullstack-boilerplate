// Code mirrored from packages/core/src/enums/photo.enum.ts; keep the values in sync.

package enum

// PhotoModerationStatus mirrors PhotoModerationStatus (packages/core enums/photo.enum.ts).
//
// PRO-24 / MOD-1 / CHA-8: moderation state of a member's photo or video: profile photos and videos
// (`moderationStatus`) and chat photos (`Message.photoStatus`).
type PhotoModerationStatus string

// PhotoModerationStatus values.
const (
	PhotoModerationStatusPending  PhotoModerationStatus = "PENDING"
	PhotoModerationStatusApproved PhotoModerationStatus = "APPROVED"
	PhotoModerationStatusRejected PhotoModerationStatus = "REJECTED"
)

// PhotoModerationStatusValues lists every PhotoModerationStatus.
var PhotoModerationStatusValues = []PhotoModerationStatus{PhotoModerationStatusPending, PhotoModerationStatusApproved, PhotoModerationStatusRejected}
