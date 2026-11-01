// Code mirrored from packages/core/src/enums/chat.enum.ts; keep the values in sync.

package enum

// MessageKind mirrors MessageKind (packages/core enums/chat.enum.ts).
//
// CHA-5: one type per message.
type MessageKind string

// MessageKind values.
const (
	MessageKindText  MessageKind = "TEXT"
	MessageKindPhoto MessageKind = "PHOTO"
)

// MessageKindValues lists every MessageKind.
var MessageKindValues = []MessageKind{MessageKindText, MessageKindPhoto}

// MessageStatus mirrors MessageStatus (packages/core enums/chat.enum.ts).
//
// CHA-11 as the sender sees it. `delivered` is Later (see chat.md CHA-11).
type MessageStatus string

// MessageStatus values.
const (
	MessageStatusSending MessageStatus = "SENDING"
	MessageStatusSent    MessageStatus = "SENT"
	MessageStatusRead    MessageStatus = "READ"
)

// MessageStatusValues lists every MessageStatus.
var MessageStatusValues = []MessageStatus{MessageStatusSending, MessageStatusSent, MessageStatusRead}
