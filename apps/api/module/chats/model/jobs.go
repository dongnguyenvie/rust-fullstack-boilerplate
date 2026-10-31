package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "chats"

// Jobs of the chats lane.
const (
	// JobCallTimeout is the delayed `chats.call-timeout` (CHA-110, CHA-113).
	JobCallTimeout = "chats.call-timeout"
	// JobRetention is `housekeeping.chats-retention` (CHA-27, CHA-93), daily at 03:00 UTC.
	JobRetention         = "housekeeping.chats-retention"
	RetentionScheduleID  = "chats-retention"
	RetentionSchedule    = "0 3 * * *"
	CallTimeoutRing      = "ring"
	CallTimeoutTimeLimit = "limit"
)

// CallTimeoutJob is the payload of chats.call-timeout: `ring` (still ringing after 30 s → MISSED)
// or `limit` (still ongoing after 2 h → ENDED).
type CallTimeoutJob struct {
	CallID string `json:"callId"`
	Kind   string `json:"kind"`
}
