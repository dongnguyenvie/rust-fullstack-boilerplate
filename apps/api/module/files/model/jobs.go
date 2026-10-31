package model

// Job names, schedules and cron of the files module.
const (
	// JobCleanupOrphans deletes unclaimed and released files.
	JobCleanupOrphans = "files.cleanup-orphans"
	// ScheduleCleanupOrphans is the schedule id of the hourly cleanup.
	ScheduleCleanupOrphans = "files-cleanup-orphans"
	// CronCleanupOrphans is every hour.
	CronCleanupOrphans = "0 * * * *"
)
