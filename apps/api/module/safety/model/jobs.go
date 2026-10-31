package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "safety"

// Jobs and their schedules.
const (
	JobNightlyLikeRatio      = "safety.nightlyLikeRatio"
	ScheduleNightlyLikeRatio = "safety:nightly-like-ratio"
	CronNightlyLikeRatio     = "0 4 * * *"
	JobPurgeSentAnyway       = "safety.purgeSentAnyway"
	SchedulePurgeSentAnyway  = "safety:purge-sent-anyway"
	CronPurgeSentAnyway      = "30 4 * * *"
)
