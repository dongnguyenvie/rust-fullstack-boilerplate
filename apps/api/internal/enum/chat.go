// Code mirrored from packages/core/src/enums/chat.enum.ts; keep the values in sync.

package enum

// CallStatus mirrors CallStatus (packages/core enums/chat.enum.ts).
//
// CHA-108. `ENDED`, `DECLINED`, `CANCELLED` and `MISSED` are final.
type CallStatus string

// CallStatus values.
const (
	CallStatusRinging   CallStatus = "RINGING"
	CallStatusOngoing   CallStatus = "ONGOING"
	CallStatusEnded     CallStatus = "ENDED"
	CallStatusDeclined  CallStatus = "DECLINED"
	CallStatusCancelled CallStatus = "CANCELLED"
	CallStatusMissed    CallStatus = "MISSED"
)

// CallStatusValues lists every CallStatus.
var CallStatusValues = []CallStatus{CallStatusRinging, CallStatusOngoing, CallStatusEnded, CallStatusDeclined, CallStatusCancelled, CallStatusMissed}

// CallEndReason mirrors CallEndReason (packages/core enums/chat.enum.ts).
//
// Why a call ended other than a hang-up (CHA-102, CHA-113, CHA-115).
type CallEndReason string

// CallEndReason values.
const (
	CallEndReasonLocked      CallEndReason = "LOCKED"
	CallEndReasonUnavailable CallEndReason = "UNAVAILABLE"
	CallEndReasonDropped     CallEndReason = "DROPPED"
	CallEndReasonTimeLimit   CallEndReason = "TIME_LIMIT"
)

// CallEndReasonValues lists every CallEndReason.
var CallEndReasonValues = []CallEndReason{CallEndReasonLocked, CallEndReasonUnavailable, CallEndReasonDropped, CallEndReasonTimeLimit}

// CallEventType mirrors CallEventType (packages/core enums/chat.enum.ts).
//
// CHA-118: what `callChanged` delivers.
type CallEventType string

// CallEventType values.
const (
	CallEventTypeRinging         CallEventType = "RINGING"
	CallEventTypeAccepted        CallEventType = "ACCEPTED"
	CallEventTypeDeclined        CallEventType = "DECLINED"
	CallEventTypeCancelled       CallEventType = "CANCELLED"
	CallEventTypeMissed          CallEventType = "MISSED"
	CallEventTypeEnded           CallEventType = "ENDED"
	CallEventTypeSettingsChanged CallEventType = "SETTINGS_CHANGED"
)

// CallEventTypeValues lists every CallEventType.
var CallEventTypeValues = []CallEventType{CallEventTypeRinging, CallEventTypeAccepted, CallEventTypeDeclined, CallEventTypeCancelled, CallEventTypeMissed, CallEventTypeEnded, CallEventTypeSettingsChanged}

// MessageKind mirrors MessageKind (packages/core enums/chat.enum.ts).
//
// CHA-5: one type per message.
type MessageKind string

// MessageKind values.
const (
	MessageKindText  MessageKind = "TEXT"
	MessageKindPhoto MessageKind = "PHOTO"
	MessageKindGif   MessageKind = "GIF"
	MessageKindVoice MessageKind = "VOICE"
	MessageKindCall  MessageKind = "CALL"
)

// MessageKindValues lists every MessageKind.
var MessageKindValues = []MessageKind{MessageKindText, MessageKindPhoto, MessageKindGif, MessageKindVoice, MessageKindCall}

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
