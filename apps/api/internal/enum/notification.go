// Code mirrored from packages/core/src/enums/notification.enum.ts; keep the values in sync.

package enum

// NotificationType mirrors NotificationType (packages/core enums/notification.enum.ts).
//
// notifications.md "Types": the kind of a push. Carried in queued jobs and push data; add values, never rename.
type NotificationType string

// NotificationType values.
const (
	NotificationTypeNewMessage NotificationType = "new_message"
)

// NotificationTypeValues lists every NotificationType.
var NotificationTypeValues = []NotificationType{NotificationTypeNewMessage}
