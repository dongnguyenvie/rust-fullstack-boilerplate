package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "moderation"

// Jobs of the module (ENG-483: the names never change).
const (
	JobScreen          = "moderation-screen"
	JobEndSuspension   = "moderation-end-suspension"
	JobSweepScreening  = "moderation-sweep-screening"
	JobSweepSuspension = "moderation-sweep-suspensions"
	JobSweepClaims     = "moderation-sweep-claims"
	JobPurgeRejected   = "moderation-purge-rejected"
	JobPurgeSelfies    = "moderation-purge-selfies"
)

// Schedules of the module (ENG-486) and their cron patterns (UTC).
const (
	ScheduleSweepScreening   = "moderation-sweep-screening"
	CronSweepScreening       = "*/10 * * * *"
	ScheduleSweepSuspensions = "moderation-sweep-suspensions"
	CronSweepSuspensions     = "0 * * * *"
	ScheduleSweepClaims      = "moderation-sweep-claims"
	CronSweepClaims          = "*/30 * * * *"
	SchedulePurgeRejected    = "moderation-purge-rejected"
	CronPurgeRejected        = "0 3 * * *"
	SchedulePurgeSelfies     = "moderation-purge-selfies"
	CronPurgeSelfies         = "30 3 * * *"
)

// ScreenAttempts is the number of attempts of a screening job (MOD-3); the last one fails closed
// to NEEDS_REVIEW (MOD-6).
const ScreenAttempts = 3

// ScreenJob is the payload of JobScreen, enqueued under id "screen:<review id>".
type ScreenJob struct {
	ReviewID string `json:"reviewId"`
}

// EndSuspensionJob is the payload of JobEndSuspension, enqueued under id
// "suspension-end:<action id>" at the end of a suspension (MOD-32).
type EndSuspensionJob struct {
	UserID   string `json:"userId"`
	ActionID string `json:"actionId"`
}
