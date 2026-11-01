package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "chats"

// Jobs of the chats lane.
const (
	// JobRetention is `housekeeping.chats-retention` (CHA-27, CHA-93), daily at 03:00 UTC.
	JobRetention        = "housekeeping.chats-retention"
	RetentionScheduleID = "chats-retention"
	RetentionSchedule   = "0 3 * * *"
)
