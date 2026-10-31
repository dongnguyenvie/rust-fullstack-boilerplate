// Code mirrored from packages/core/src/enums/notification.enum.ts; keep the values in sync.

package enum

// NotificationType mirrors NotificationType (packages/core enums/notification.enum.ts).
//
// notifications.md "Types": the kind of a push. Carried in queued jobs and push data; add values, never rename.
type NotificationType string

// NotificationType values.
const (
	NotificationTypeNewMatch            NotificationType = "new_match"
	NotificationTypeNewMessage          NotificationType = "new_message"
	NotificationTypeSuperLike           NotificationType = "super_like"
	NotificationTypeMatchExpiring       NotificationType = "match_expiring"
	NotificationTypeIncomingCall        NotificationType = "incoming_call"
	NotificationTypeMissedCall          NotificationType = "missed_call"
	NotificationTypeVerificationDecided NotificationType = "verification_decided"
)

// NotificationTypeValues lists every NotificationType.
var NotificationTypeValues = []NotificationType{NotificationTypeNewMatch, NotificationTypeNewMessage, NotificationTypeSuperLike, NotificationTypeMatchExpiring, NotificationTypeIncomingCall, NotificationTypeMissedCall, NotificationTypeVerificationDecided}
