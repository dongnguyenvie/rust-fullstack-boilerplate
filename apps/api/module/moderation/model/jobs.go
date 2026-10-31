package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "moderation"

// Jobs of the module (ENG-483: the names never change).
const (
	JobEndSuspension   = "moderation-end-suspension"
	JobSweepSuspension = "moderation-sweep-suspensions"
	JobSweepClaims     = "moderation-sweep-claims"
)

// Schedules of the module (ENG-486) and their cron patterns (UTC).
const (
	ScheduleSweepSuspensions = "moderation-sweep-suspensions"
	CronSweepSuspensions     = "0 * * * *"
	ScheduleSweepClaims      = "moderation-sweep-claims"
	CronSweepClaims          = "*/30 * * * *"
)

// EndSuspensionJob is the payload of JobEndSuspension, enqueued under id
// "suspension-end:<action id>" at the end of a suspension (MOD-32).
type EndSuspensionJob struct {
	UserID   string `json:"userId"`
	ActionID string `json:"actionId"`
}
